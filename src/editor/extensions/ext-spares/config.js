/**
 * @file config.js
 *
 * @license MIT
 *
 * The template and the user's editor settings from spares, shaped like
 * `spares_core::api::image_occlusion::ImageOcclusionEditorSetup`. The spares frontend passes it in
 * the `config` URL parameter. Missing settings are left to `index.html`.
 *
 * It is `null` when the editor isn't embedded in spares, as in svgedit's own tests: `index.html`
 * then leaves svgedit's defaults alone.
 */

const urlParams = new URLSearchParams(window.location.search)

const read = () => {
  if (urlParams.get('embedded') !== '1') return null
  try {
    return JSON.parse(urlParams.get('config') ?? '{}')
  } catch (error) {
    console.error('Invalid image occlusion editor config', error)
    return {}
  }
}

export const sparesConfig = read()
