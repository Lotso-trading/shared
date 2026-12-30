## [1.3.0](https://github.com/Lotso-trading/shared/compare/v1.2.1...v1.3.0) (2026-12-30)

### ✨ Features

* **notify-lotso-core:** dispatch submodule update for lotso-core on push ([43debc2](https://github.com/Lotso-trading/shared/commit/43debc23d76e67cab118996648c20a08bed6099e))
* **risk:** add new risk configuration options and validation rules ([e72b945](https://github.com/Lotso-trading/shared/commit/e72b94567dd7e36e1d24560e4295413cb09892ca))

### ♻️ Code Refactoring

* **risk:** enhance order decision simulation error handling ([09937e5](https://github.com/Lotso-trading/shared/commit/09937e52ae13bf4d19bd0514566f767b5478450a))

### 📦 Dependencies

* **deps:** update biome schema version to 2.6.11 ([b9a934b](https://github.com/Lotso-trading/shared/commit/b9a934b222bab42589906f1223281e4e7c335a5a))
* **deps:** update version and build number in deno.json ([8351673](https://github.com/Lotso-trading/shared/commit/8351673ebe59222be45b7f67d1f9af0a42af76f3))

## [1.2.1](https://github.com/Lotso-trading/shared/compare/v1.2.0...v1.2.1) (2026-12-11)

### ♻️ Code Refactoring

* **risk:** extract pushStep function for order simulation steps ([4f43276](https://github.com/Lotso-trading/shared/commit/4f4327682d2c1f03402420050c569c5f2f66976c))

### 📦 Dependencies

* **deps:** increment build version to 18 and update formatting ([434796e](https://github.com/Lotso-trading/shared/commit/434796e3d2260c878270f57cbf499a813c22fbee))

## [1.2.0](https://github.com/Lotso-trading/shared/compare/v1.1.0...v1.2.0) (2026-12-08)

### ✨ Features

* **shared:** add V2 auth, RBAC, system config, notifications and logs schemas ([e3dd61a](https://github.com/Lotso-trading/shared/commit/e3dd61ae24ec0c575a7bea2fec47f73bb1f26e5c))
* **shared:** support per-whale independent trading, slippage, simu and notification rules ([0e6e645](https://github.com/Lotso-trading/shared/commit/0e6e6458dbb2e0281c7d7176985716833755bc70))
* **version:** enhance build version formatting to omit zero builds ([e5eea7c](https://github.com/Lotso-trading/shared/commit/e5eea7c6329cf5b710020032bada4e4054bd5c24))

### 🐛 Bug Fixes

* **shared:** address final whole-branch review findings ([6cf904e](https://github.com/Lotso-trading/shared/commit/6cf904e13b432ed440c82ef479f994e553424821))

## [1.1.0](https://github.com/Lotso-trading/shared/compare/v1.0.0...v1.1.0) (2026-12-06)

### ✨ Features

* **ci:** add workflow_dispatch trigger for manual CI execution ([212b643](https://github.com/Lotso-trading/shared/commit/212b643b405eb1555b950a915c266f15559db077))
* **schemas:** add whale trade schema and rejection category handling ([4ad1dbf](https://github.com/Lotso-trading/shared/commit/4ad1dbfcc70f3541061d067ed3dd5def8e54e7f7))
* **schemas:** expand API schemas to include performance and rejection metrics ([7fc91d1](https://github.com/Lotso-trading/shared/commit/7fc91d1224fef472ec46e23c88a81ff122299dca))
* **schemas:** expand API schemas with new trading and position features ([cceb1fb](https://github.com/Lotso-trading/shared/commit/cceb1fb06af8a98f4a3e53749a9562f27752ebcb))
* **schemas:** expand position and trade schemas to include cancelled states ([c014deb](https://github.com/Lotso-trading/shared/commit/c014deb566542accc05b798c5b58d65705dff5ac))
* **targets:** extend target schemas with price bounds and sizing options ([716c4ec](https://github.com/Lotso-trading/shared/commit/716c4eca805ef46d63549e345491d618808be92e))
* **version:** add version utility functions for semantic versioning ([4a2b9ac](https://github.com/Lotso-trading/shared/commit/4a2b9acec2996f83dde256b10f276c898c5e5fe3))

### 🐛 Bug Fixes

* **ci:** skip npm publish if package already exists in registry ([1a83b37](https://github.com/Lotso-trading/shared/commit/1a83b37095baef93e6c07d758764078031d680d0))

### 📦 Dependencies

* **deps:** add .npmrc for [@lotso-trading](https://github.com/lotso-trading) registry configuration ([8037792](https://github.com/Lotso-trading/shared/commit/8037792130cecd8b954e19b92799bed2f7960567))
* **deps:** update biome schema version to 2.6.10 and increment build version to 17 ([941f3c0](https://github.com/Lotso-trading/shared/commit/941f3c010c3e0fc8d81a1277b99b08ee2d2d3d48))
* **deps:** update build version to 16 in deno.json ([07db313](https://github.com/Lotso-trading/shared/commit/07db31368cb87db37d568dfbea53a0ae411d3556))
* **deps:** update build version to 7 in deno.json ([9d4af0d](https://github.com/Lotso-trading/shared/commit/9d4af0dbff2421a94acc0f5a5075522fb182e8c1))
