# Android Release Signing Guide

By default, the **Build & Release Android APK** GitHub Actions workflow (`.github/workflows/android-release.yml`) signs standalone APKs with Android's default debug test keystore so you can immediately sideload and test builds.

For **production releases**—and so Android lets you upgrade seamlessly in-place over older versions without uninstalling first—configure your own persistent release keystore via GitHub Repository Secrets.

> [!IMPORTANT]
> Switching from the default debug keystore to a custom release keystore changes the APK signing certificate. Android requires a one-time uninstall of any previously debug-signed build before installing your first custom-signed APK. All subsequent updates signed with the same keystore will install directly in-place.

---

## 1. Generate a Release Keystore

Run `keytool` (included with JDK 17/21 or Android Studio) on your local machine:

```bash
keytool -genkeypair \
  -v \
  -storetype PKCS12 \
  -keystore vndb-mobile-release.keystore \
  -alias vndb-mobile \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

You will be prompted to set a **keystore password**, **key password** (can match the keystore password for PKCS12), and certificate metadata (name/organization).

> [!CAUTION]
> **Never commit `.keystore` or `.jks` files to Git.** Both extensions are listed in `.gitignore`. Store a secure backup of `vndb-mobile-release.keystore` and its passwords in a password manager—if you lose the keystore, you cannot sign in-place updates for existing installs.

---

## 2. Base64-Encode the Keystore

Encode the binary keystore file into a single-line base64 string:

- **Linux**:
  ```bash
  base64 -w 0 vndb-mobile-release.keystore
  ```
- **macOS**:
  ```bash
  base64 -i vndb-mobile-release.keystore | tr -d '\n'
  ```
- **Windows (PowerShell)**:
  ```powershell
  [Convert]::ToBase64String([IO.File]::ReadAllBytes("vndb-mobile-release.keystore")) | Set-Clipboard
  ```

---

## 3. Add GitHub Repository Secrets

In GitHub, open your repository and go to:

**Settings → Secrets and variables → Actions → New repository secret**

Add the following secrets:

| Secret Name | Required | Description |
| :--- | :--- | :--- |
| `ANDROID_KEYSTORE_BASE64` | Yes | Single-line base64 output from Step 2 |
| `ANDROID_KEYSTORE_PASSWORD` | Yes | Password entered when creating the keystore |
| `ANDROID_KEY_ALIAS` | Yes | Key alias (e.g. `vndb-mobile`) |
| `ANDROID_KEY_PASSWORD` | Optional | Key password if different from `ANDROID_KEYSTORE_PASSWORD` (falls back to keystore password when omitted) |

---

## 4. Build & Verify a Signed Release

Trigger a release either by:

1. Pushing a semver tag:
   ```bash
   git tag v1.1.0
   git push origin v1.1.0
   ```
2. Or manually running **Actions → Build & Release Android APK → Run workflow** and supplying a `release_tag` (e.g. `v1.1.0`).

When the 3 required secrets are present, the workflow automatically:
- Decodes the keystore temporarily on the runner (`rm -f` immediately after signing),
- Signs the release APK with `apksigner sign`,
- Runs `apksigner verify --verbose`,
- Generates a `.sha256` checksum file,
- Reports **Signing: Custom release keystore** in the GitHub Release notes, and
- Publishes the APK and checksum as GitHub Release assets.
