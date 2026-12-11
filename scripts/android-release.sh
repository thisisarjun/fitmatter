#!/bin/sh
# Builds a release APK and signs it with the upload key; bump expo.android.versionCode in app.json first.
set -e
cd "$(dirname "$0")/.."
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
SDK="$ANDROID_HOME"
TOOLS="$SDK/build-tools/$(ls "$SDK/build-tools" | sort -V | tail -1)"
KEYSTORE="$HOME/.android-keys/fitmatter-upload.jks"
KS_PASS="$(security find-generic-password -a fitmatter-upload -s fitmatter-android-keystore -w)"
export KS_PASS

VERSION="$(node -p "require('./app.json').expo.android.versionCode")"
# android/ only reads app.json at prebuild, so copy the version code across.
sed -i '' "s/versionCode [0-9]*/versionCode $VERSION/" android/app/build.gradle

(cd android && ./gradlew assembleRelease)

OUT="$HOME/Downloads/fitmatter-android-$VERSION.apk"
# The generated release build is signed with the debug key; apksigner replaces that signature.
"$TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KS_PASS --out "$OUT" android/app/build/outputs/apk/release/app-release.apk
"$TOOLS/apksigner" verify --print-certs "$OUT" | grep SHA-256
echo "$OUT"
