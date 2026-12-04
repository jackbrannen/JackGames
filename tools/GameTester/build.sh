#!/bin/zsh
# Builds "Game Tester.app", installs it into /Applications, and publishes it for
# the other Mac. Build output goes to /tmp to keep it out of Dropbox.
set -e
cd "${0:A:h}"

BUILD=/tmp/gametester-build
APP="Game Tester.app"
source "$HOME/Library/CloudStorage/Dropbox-Personal/Claude - Personal/Sparkle/sparkle.sh"

# Built from a copy: Swift runs git status on the enclosing repo, and that takes many minutes on Games in Dropbox.
mkdir -p "$BUILD/src"
rsync -a --delete Package.swift Sources "$BUILD/src/"
swift build -c release --package-path "$BUILD/src" --scratch-path "$BUILD" $(sparkle_swift_flags)

# Icon: only redrawn when make-icon.swift changes.
ICNS="$BUILD/AppIcon.icns"
if [[ ! -f "$ICNS" || Icon/make-icon.swift -nt "$ICNS" ]]; then
  ICONSET="$BUILD/AppIcon.iconset"
  rm -rf "$ICONSET" && mkdir -p "$ICONSET"
  swift Icon/make-icon.swift "$BUILD/icon-1024.png"
  for s in 16 32 128 256 512; do
    sips -z $s $s "$BUILD/icon-1024.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
    sips -z $((s * 2)) $((s * 2)) "$BUILD/icon-1024.png" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
  done
  iconutil -c icns "$ICONSET" -o "$ICNS"
fi

# Assembled and signed outside Dropbox (Dropbox's file metadata breaks
# codesign), then installed into /Applications, where all Mac apps live.
STAGE="$BUILD/$APP"
rm -rf "$STAGE"
mkdir -p "$STAGE/Contents/MacOS" "$STAGE/Contents/Resources"
cp "$BUILD/release/GameTester" "$STAGE/Contents/MacOS/GameTester"
cp Info.plist "$STAGE/Contents/Info.plist"
cp "$ICNS" "$STAGE/Contents/Resources/AppIcon.icns"
sparkle_finish "$STAGE"


rm -rf "/Applications/$APP"
ditto "$STAGE" "/Applications/$APP"
touch "/Applications/$APP" # nudge Finder to pick up the new icon
echo "Installed /Applications/$APP"
sparkle_publish "$STAGE"
