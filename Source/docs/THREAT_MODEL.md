# Threat model / مدل تهدید

| # | Threat | Mitigation in v1.0 | Residual risk |
|---|---|---|---|
| 1 | Theft of app storage (adb backup, root, forensic copy) | All data AES-256-GCM encrypted; `allowBackup=false`; KDF ≥ 300k iterations | Weak master password can be brute-forced offline |
| 2 | Offline guessing of master password | zxcvbn policy (≥10 chars, score ≥ 3), per-device calibrated PBKDF2, random salt | GPU attackers; PBKDF2 is less memory-hard than Argon2id |
| 3 | Tampering with ciphertext / swapping blobs | GCM tag + AAD per role/vault id → `CORRUPT` error, no silent acceptance | Attacker can delete data (availability) |
| 4 | Backup tampering / wrong password | Header is AAD, separate salt; verified right after creation; import never overwrites | Backup text stored in an untrusted place is still offline-attackable (needs a strong backup password) |
| 5 | Root / debugger / memory dump while unlocked | Lock on background, auto-lock, emergency lock | Data is in RAM while unlocked; cannot be fully wiped from JS |
| 6 | Clipboard sniffing | Auto-clear timer, reveal-on-demand | Other apps may read in the meantime |
| 7 | Shoulder surfing / screenshots / recents | Secrets masked by default; `FLAG_SECURE`; reveal auto-hides | Camera pointed at the screen |
| 8 | Network exfiltration (malicious update, injected script) | No INTERNET permission; CSP `connect-src 'none'`; `shouldInterceptRequest` blocks foreign hosts | A compromised build/signing key could ship different code — protect the keystore |
| 9 | Autofill phishing | Not applicable: Autofill service is **not implemented** | — |
| 10 | Brute force at the lock screen | Throttling after 5 failures + KDF cost | Throttle state can be reset with file access |
| 11 | Lost master password | Recovery key (160-bit) | Both lost = data lost (by design, no backdoor) |
| 12 | Old / malicious WebView | Min WebView 64; boot diagnostics | Vulnerabilities in the system WebView are outside the app's control |

*No external audit; model written by the developers.* / *ممیزی خارجی انجام نشده است.*
