# MarkIt Storage Core Optimization Spec

- **Scope**: MarkIt Storage vault persistence layer, payload compression, and batch transaction pipelining.
- **Goal**: Minimize Firestore write amplification and bandwidth overhead during high-frequency telemetry & item sync.
- **Key Architecture**:
  1. **Payload Delta Compression**: Compress item state snapshots using dictionary-based delta encoding before write.
  2. **Batch Pipelining Queue**: Debounce rapid item metadata mutations into single atomic batched writes (`writeBatch`).
  3. **Local Cache Invalidation**: TTL-bounded optimistic client caching to reduce redundant read operations.
- **Invariant**: Preserves standard Firestore security rules (`Items/{QRCode}`) and transactional consistency.
