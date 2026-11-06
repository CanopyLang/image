# Changelog — canopy/image

## 2.0.0

- One image handle (CONSOLIDATION W2-6): `ImageHandle` is now an alias of `Native.Blob.Image`
  (canopy/native 0.2.0), the handle every capability package shares, so a decoded image passes to
  `Album.save`, `ShareImage.image`, `RestoreEngine.process` and `Native.BeforeAfter` unconverted.
- Removed `handleToInt`, `adopt`, `release`, `bitmap` and `bitmapHandle`; they live in `Native.Blob`.
  The host modules' `release` method is gone; `Native.Blob.release` goes to the host-resident
  `Blob` module, which frees a handle from any producer.
- Android `encodeToFile` encodes through the shared `CanopyBlobs.compressTo` (also used by
  canopy/album and canopy/share-image), and deletes a partly written file on failure. The file
  extension comes from the host's `CanopyImageCodec`.
- Dropped the canopy/virtual-dom dependency; requires canopy/native 0.2.0+.

**Migration:** `Image.ImageHandle` etc. are now `Native.Blob.Image`. Replace `X.handleToInt h`
with `Native.Blob.toInt h`, `X.release h toMsg` with `Task.attempt toMsg (Native.Blob.release h)`,
`X.bitmap` / `X.bitmapHandle` with `Native.Blob.bitmap` / `Native.Blob.bitmapHandle`, and
`Image.adopt` with `Native.Blob.adopt`.
