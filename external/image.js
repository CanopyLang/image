// canopy/image — external FFI shim.
//
// IMPORTANT: src/Image.can does NOT `foreign import` this file. Every native call it makes
// goes through `Native.Module` (canopy/native's external/native-module.js): the generic
// __canopy_call ABI, module "Image", methods decode/dimensions/resize/encodeToFile/composite
// /release. The REAL work lives in the host module:
//   • Android: com.canopyhost.modules.ImageModule  (BitmapFactory/ImageDecoder + the blob bridge)
//   • iOS:     the "Image" NativeModule (CGImageSource + the CGImage<->Blob bridge)
//
// So this file is a THIN companion, kept for two reasons:
//   1. It documents, in one place, the JSON wire shapes the host module must speak — the
//      contract the ImageModule.java <-> Image.can pair agree on.
//   2. It provides the Node TEST-HARNESS mock so `canopy/image`'s pure logic can be exercised
//      off-device (mirrors native-module.js's CommonJS export at the bottom, and the harness's
//      harness/mock-native-modules.js). On Hermes `module` is undefined and this whole block is
//      skipped — the package behaves as if this file were absent.
//
// THE WIRE CONTRACT (host module "Image"):
//   decode       args {uri}                        -> {image:<handle>, width, height}
//   dimensions   args {image:<handle>}             -> {width, height}
//   resize       args {image, maxWidth, maxHeight} -> {image:<handle>, width, height}
//   encodeToFile args {image, format:"jpeg"|"png", quality:0..1} -> {uri:"file://…"}
//   composite    args {dst, src, x, y}             -> {image:<handle>, width, height}
//   release      args {image}                      -> null
// Binary NEVER appears here: only int handles + JSON. A handle names a Blob in the native
// BlobRegistry (canopy/native host/shared/cpp/CanopyBlobs.h).

// ----------------------------------------------------------------------------
// Node test-harness mock. Registers an in-memory "Image" module on the same mock-native
// bus the canopy/native harness installs, so Image.decode/resize/etc. resolve without a
// device. Pixels are faked as {w,h} records keyed by a fake handle; the shapes match the
// wire contract above so the Canopy decoders are exercised for real.
// ----------------------------------------------------------------------------

function _Image_installMock(bus) {
    // `bus` is harness/mock-native-modules.js's registry: bus.register(name, handler) where
    // handler(method, args, resolve) and resolve(errJson, resultJson) mirrors __canopy_resolve.
    var blobs = Object.create(null);
    var nextHandle = 1;

    function put(w, h) { var id = nextHandle++; blobs[id] = { w: w, h: h }; return id; }

    bus.register('Image', function (method, args, resolve) {
        try {
            switch (method) {
                case 'decode': {
                    // The mock can't actually decode; report a fixed budget-clamped size.
                    var h1 = put(1024, 768);
                    return resolve('', JSON.stringify({ image: h1, width: 1024, height: 768 }));
                }
                case 'dimensions': {
                    var b = blobs[args.image];
                    if (!b) { return resolve(JSON.stringify({ code: 'rejected', message: 'unknown handle' }), ''); }
                    return resolve('', JSON.stringify({ width: b.w, height: b.h }));
                }
                case 'resize': {
                    var src = blobs[args.image] || { w: 1024, h: 768 };
                    var s = Math.min(args.maxWidth / src.w, args.maxHeight / src.h, 1);
                    var w = Math.max(1, Math.round(src.w * s)), hh = Math.max(1, Math.round(src.h * s));
                    var h2 = put(w, hh);
                    return resolve('', JSON.stringify({ image: h2, width: w, height: hh }));
                }
                case 'encodeToFile':
                    return resolve('', JSON.stringify({ uri: 'file:///tmp/canopy-mock-' + args.image + '.' + (args.format || 'jpeg') }));
                case 'composite': {
                    var d = blobs[args.dst] || { w: 1024, h: 768 };
                    var h3 = put(d.w, d.h);
                    return resolve('', JSON.stringify({ image: h3, width: d.w, height: d.h }));
                }
                case 'release':
                    delete blobs[args.image];
                    return resolve('', 'null');
                default:
                    return resolve(JSON.stringify({ code: 'module_not_found', message: 'Image.' + method }), '');
            }
        } catch (e) {
            return resolve(JSON.stringify({ code: 'rejected', message: String(e) }), '');
        }
    });
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { installMock: _Image_installMock };
}
