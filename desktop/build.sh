#!/bin/zsh
# 產生三個桌面版：Mac（Apple 晶片）、Mac（Intel）、Windows 64 位元。輸出在 desktop/out/。
set -eu
cd "$(dirname "$0")"
(cd .. && python3 build.py)
cp "../PDF小幫手.html" app.html
[ -d node_modules/electron ] || npm install --no-save --ignore-scripts electron@45.8.2 @electron/packager@20.3.1
rm -rf out && mkdir out
common=(--electron-version=45.8.2 --asar --overwrite --out=out/build --app-version=1.0.0 --ignore='^/(out|build\.sh|README\.md|node_modules)($|/)')
npx --no-install electron-packager . "PDF小幫手" --platform=darwin --arch=arm64 --app-bundle-id=local.tarshar.pdfhelper $common
npx --no-install electron-packager . "PDF小幫手" --platform=darwin --arch=x64 --app-bundle-id=local.tarshar.pdfhelper $common
npx --no-install electron-packager . "PDFHelper" --platform=win32 --arch=x64 --win32metadata.ProductName="PDF小幫手" --win32metadata.FileDescription="PDF小幫手" $common
for a in arm64 x64; do
  app="out/build/PDF小幫手-darwin-$a/PDF小幫手.app"
  codesign --force --deep --sign - "$app"
  codesign --verify --deep "$app"
done
ditto -c -k --keepParent "out/build/PDF小幫手-darwin-arm64/PDF小幫手.app" out/PDFHelper-Mac-AppleChip.zip
ditto -c -k --keepParent "out/build/PDF小幫手-darwin-x64/PDF小幫手.app" out/PDFHelper-Mac-Intel.zip
(cd out/build && mv PDFHelper-win32-x64 PDFHelper && zip -qry ../PDFHelper-Windows-x64.zip PDFHelper)
ls -la out
