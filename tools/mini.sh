#!/bin/bash
# The Mutt's app on the Mac mini: build, test, put it on the phone, send it to App Store Connect.
# The mini's build runner calls this for any task that starts with mu-  (see ios/README.md).
cd "$(dirname "$0")/.." || exit 1
R=../GoldInfinityApp/.runner; BID=com.samuelling.themutt; mkdir -p .build
PROJ=(-project ios/Mutt.xcodeproj -scheme Mutt -derivedDataPath .build/dd)
sim() { xcrun simctl list devices available | grep -E "^ +$1 \(" | head -1 | grep -oE "[0-9A-F-]{36}"; }
bg() { ( "$@"; echo "exit $?" ) > .build/bg.log 2>&1 & echo "started in the background: .build/bg.log"; }
case "$1" in
  mu-build-sim) xcodebuild "${PROJ[@]}" -configuration Debug -destination 'generic/platform=iOS Simulator' -quiet build ;;
  mu-sim)       # the app's own self-test: both bands and the radio. Its lines start with SELFTEST
    id=$(sim "$(cat .build/sim_kind 2>/dev/null || echo 'iPhone 18 Pro')"); echo "sim $id"; [ -n "$id" ] || exit 1
    xcrun simctl boot "$id" 2>/dev/null; xcrun simctl bootstatus "$id" -b >/dev/null
    xcrun simctl install "$id" .build/dd/Build/Products/Debug-iphonesimulator/Mutt.app || exit 1
    ( xcrun simctl launch --console --terminate-running-process "$id" $BID -selftest > .build/console.log 2>&1 & )
    sleep "${MU_WAIT:-100}"; xcrun simctl io "$id" screenshot .build/sim.png >/dev/null 2>&1
    xcrun simctl terminate "$id" $BID; xcrun simctl shutdown "$id"; grep SELFTEST .build/console.log | cut -c1-300 | tail -30 ;;
  mu-build-phone) xcodebuild "${PROJ[@]}" -configuration Release -destination 'generic/platform=iOS' -allowProvisioningUpdates -quiet build ;;
  mu-phone)     # put it on Sam's iPhone and open it
    d=$(cat "$R/device_id")
    xcrun devicectl device install app --device "$d" .build/dd/Build/Products/Release-iphoneos/Mutt.app && xcrun devicectl device process launch --device "$d" $BID ;;
  mu-archive)   rm -rf .build/Mutt.xcarchive
    bg xcodebuild "${PROJ[@]}" -configuration Release -destination 'generic/platform=iOS' -archivePath .build/Mutt.xcarchive -allowProvisioningUpdates archive ;;
  mu-upload)    # sends the archive to App Store Connect
    cat > .build/export.plist <<'PL'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>upload</string>
<key>teamID</key><string>Y4HDFDP479</string>
<key>signingStyle</key><string>automatic</string>
<key>uploadSymbols</key><true/>
<key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PL
    bg xcodebuild -exportArchive -archivePath .build/Mutt.xcarchive -exportOptionsPlist .build/export.plist -exportPath .build/export -allowProvisioningUpdates ;;
  *) echo "unknown task: $1"; exit 2 ;;
esac
