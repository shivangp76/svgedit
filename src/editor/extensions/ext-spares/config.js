/**
 * @file config.js
 *
 * @license MIT
 *
 * The template and the user's editor settings from spares, shaped like
 * `spares_core::api::image_occlusion::ImageOcclusionEditorConfig`. The standalone editor may also be
 * given a `background` (`{ url, name }`) to open.
 *
 * The spares frontend passes it in the `config` URL parameter. The standalone editor fetches it
 * from the dev server, which `spares_frontend --image-occlusion` gives it to. Missing settings
 * are left to `index.html`.
 *
 * It is `null` when the editor runs outside spares (the fetch fails), as in svgedit's own tests:
 * `index.html` then leaves svgedit's defaults alone.
 */

export const STANDALONE_CONFIG_PATH = '/__spares/image-occlusion-editor.json'

const urlParams = new URLSearchParams(window.location.search)

const load = async () => {
  if (urlParams.get('embedded') === '1') {
    try {
      return JSON.parse(urlParams.get('config') ?? '{}')
    } catch (error) {
      console.error('Invalid image occlusion editor config', error)
      return {}
    }
  }
  try {
    const res = await fetch(STANDALONE_CONFIG_PATH)
    if (res.ok) return await res.json()
    console.error(`Failed to fetch ${STANDALONE_CONFIG_PATH}: ${res.status}`)
  } catch (error) {
    console.error(`Failed to fetch ${STANDALONE_CONFIG_PATH}`, error)
  }
  return null
}

// A promise, not the awaited config: a top-level await would stop the iife build, which inlines the
// extensions
export const loadSparesConfig = load()
