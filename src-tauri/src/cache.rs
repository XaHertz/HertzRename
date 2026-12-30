use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::RwLock;
use std::time::{SystemTime, UNIX_EPOCH};

const TTL_SECS: u64 = 60 * 60 * 24; // 24 hours
const MAX_ENTRIES: usize = 200;

#[derive(Debug, Clone, Serialize, Deserialize)]
struct CacheEntry {
    created_at: u64,
    payload: serde_json::Value,
}

pub struct DiskCache {
    path: PathBuf,
    entries: RwLock<HashMap<String, CacheEntry>>,
}

impl DiskCache {
    pub fn new(cache_dir: &Path) -> Self {
        let path = cache_dir.join("metadata_cache.json");
        let entries = fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str::<HashMap<String, CacheEntry>>(&s).ok())
            .unwrap_or_default();
        Self {
            path,
            entries: RwLock::new(entries),
        }
    }

    fn now_secs() -> u64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs()
    }

    pub fn get<T: DeserializeOwned>(&self, key: &str) -> Option<T> {
        let now = Self::now_secs();
        let guard = self.entries.read().ok()?;
        let entry = guard.get(key)?;
        if now.saturating_sub(entry.created_at) > TTL_SECS {
            return None;
        }
        serde_json::from_value(entry.payload.clone()).ok()
    }

    pub fn set<T: Serialize>(&self, key: String, value: &T) {
        let Ok(payload) = serde_json::to_value(value) else {
            return;
        };
        let now = Self::now_secs();
        let snapshot = {
            let Ok(mut guard) = self.entries.write() else {
                return;
            };
            guard.retain(|_, v| now.saturating_sub(v.created_at) <= TTL_SECS);
            if guard.len() >= MAX_ENTRIES {
                if let Some(oldest_key) = guard
                    .iter()
                    .min_by_key(|(_, v)| v.created_at)
                    .map(|(k, _)| k.clone())
                {
                    guard.remove(&oldest_key);
                }
            }
            guard.insert(
                key,
                CacheEntry {
                    created_at: now,
                    payload,
                },
            );
            guard.clone()
        };

        // Best-effort persistence; never fail the caller on cache write errors.
        if let Some(parent) = self.path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if let Ok(json) = serde_json::to_string(&snapshot) {
            let _ = fs::write(&self.path, json);
        }
    }

    pub fn clear(&self) {
        if let Ok(mut guard) = self.entries.write() {
            guard.clear();
        }
        let _ = fs::remove_file(&self.path);
    }
}
