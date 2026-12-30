/**
 * @file ext-spares.js
 *
 * @license MIT
 *
 *
 */
import { sparesConfig } from './config.js'
import { createShortcutsDialog } from './shortcuts.js'

const name = 'spares'

// The spares frontend embeds the editor in an iframe with `?embedded=1`. It then provides the
// image and SVG, and saves them to the server, through `window.sparesBridge`.
const urlParams = new URLSearchParams(window.location.search)
const embedded = urlParams.get('embedded') === '1'

// Menu items that would replace the image occlusion or save it somewhere spares cannot see
const EMBEDDED_HIDDEN_TOOLS = [
  'tool_clear',
  'tool_open',
  'tool_save',
  'tool_save_as',
  'tool_docprops',
  'tool_editor_homepage'
]

// Number keys select layers
const SHORTCUT_LAYERS = { 1: 'Markup', 2: 'Clozes' }

// Stored on each cloze for the image occlusion parser
const clozeSettingsDataKey = 'cloze-settings'
const clozeSettingsKey = `data-${clozeSettingsDataKey}`

const loadExtensionTranslation = async function (svgEditor) {
  let translationModule
  const lang = svgEditor.configObj.pref('lang')
  try {
    translationModule = await import(`./locale/${lang}.js`)
  } catch (_error) {
    console.warn(`Missing translation (${lang}) for ${name} - using 'en'`)
    translationModule = await import('./locale/en.js')
  }
  svgEditor.i18next.addResourceBundle(lang, name, translationModule.default)
}

export default {
  name,
  async init (_S) {
    const svgEditor = this
    const { svgCanvas } = svgEditor
    const { $id, $click } = svgCanvas
    await loadExtensionTranslation(svgEditor)

    // Shapes drawn after loading should be clozes. Loading a string does not refresh the layers
    // panel, so it is repopulated.
    const selectClozesLayer = () => {
      svgCanvas.setCurrentLayer('Clozes')
      svgEditor.layersPanel.populateLayers()
    }

    const setup = async () => {
      // Outside spares, the drawing stays svgedit's
      if (!sparesConfig?.template) return
      await svgEditor.loadFromString(sparesConfig.template)
      selectClozesLayer()
      svgEditor.bottomPanel.changeZoom('canvas')
      // Undoing the template would remove the layers the parser looks for
      svgCanvas.undoMgr.resetUndoStack()
    }

    const setBackgroundImage = (imageURL, width, height, title) => {
      svgCanvas.setBackground('#000', imageURL)
      svgEditor.svgCanvas.setResolution(width, height)
      svgEditor.bottomPanel.changeZoom('canvas')
      if (title) svgEditor.topPanel.updateTitle(title)
    }

    let resolveReady
    const ready = new Promise((resolve) => { resolveReady = resolve })
    if (embedded) {
      window.sparesBridge = {
        ready,
        /**
         * Shows `imageUrl` behind the clozes in `svg`, or the template for a new image
         * occlusion. The canvas takes the image's size, which the parser expects of the clozes
         * file.
         */
        async load ({ imageUrl, width, height, svg, title }) {
          await svgEditor.loadFromString(svg ?? sparesConfig.template, { noAlert: true })
          selectClozesLayer()
          setBackgroundImage(imageUrl, width, height, title)
          // Loading is not an edit the user would want to undo or be warned about
          svgCanvas.undoMgr.resetUndoStack()
        },
        getClozesSvg () {
          svgCanvas.clearSelection()
          return svgCanvas.getSvgString()
        },
        isDirty () {
          return svgCanvas.undoMgr.getUndoStackSize() > 0
        }
      }
    }

    const showInput = (on) => {
      $id('elem_cloze_settings').style.display = (on) ? 'block' : 'none'
    }

    return {
      name: svgEditor.i18next.t(`${name}:name`),
      // The callback should be used to load the DOM with the appropriate UI items
      callback () {
        setup()

        // Add Cloze Settings input
        const element = document.createElement('template')
        const label0 = `${name}:contextTools.0.label`
        const title0 = `${name}:contextTools.0.title`
        element.innerHTML = `
        <se-input id="elem_cloze_settings" data-attr="${clozeSettingsDataKey}" size="10" label="${label0}" title="${title0}"></se-input>`
        // const classNames = [
        //   // Rectangle,
        //   "rect_panel",
        //   // Circle,
        //   "circle_panel",
        //   // Ellipse,
        //   "ellipse_panel",
        //   // Line,
        //   // "line_panel",
        //   // Polyline,
        //   // Polygon,
        //   "polygon_panel",
        //   // Path,
        //   // "path_node_panel", // This is for an edge within a path
        // ]
        // for (const className of classNames) {
        //   $qa(`.${className}`).forEach(el => el.appendChild(element.content.cloneNode(true)))
        // }
        $id('editor_panel').appendChild(element.content.cloneNode(true))
        $id('elem_cloze_settings').addEventListener('change', (event) => {
          svgCanvas.changeSelectedAttribute(clozeSettingsKey, event.target.value)
        })
        // Hand the keyboard back to the editor's shortcuts. Blurring commits the value.
        $id('elem_cloze_settings').addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === 'Escape') document.activeElement.blur()
        })
        document.addEventListener('keydown', (event) => {
          // Like the editor's shortcuts, ignore keys typed into inputs
          if (event.target.nodeName !== 'BODY' || event.metaKey || event.ctrlKey || event.altKey) return
          const layer = SHORTCUT_LAYERS[event.key]
          if (layer && !event.shiftKey) {
            svgCanvas.clearSelection()
            svgCanvas.setCurrentLayer(layer)
            svgEditor.layersPanel.populateLayers()
          } else if (event.key === 'C' && event.shiftKey) {
            const input = $id('elem_cloze_settings')
            if (input.style.display === 'none') return
            input.$input.focus()
          } else {
            return
          }
          event.preventDefault()
        })

        // Keyboard shortcuts popup, last in the main menu
        const label1 = `${name}:contextTools.1.label`
        const shortcutsTemplate = `
        <se-menu-item id="tool_spares_shortcuts" label="${label1}" shortcut="shift+?" src="context_menu.svg"></se-menu-item>`
        svgCanvas.insertChildAtIndex($id('main_button'), shortcutsTemplate, Infinity)
        $click($id('tool_spares_shortcuts'), createShortcutsDialog(embedded))

        if (embedded) {
          // A stylesheet also hides tools other extensions have not added yet
          const style = document.createElement('style')
          style.textContent = `${EMBEDDED_HIDDEN_TOOLS.map((id) => `#${id}`).join(', ')} { display: none !important; }`
          document.head.appendChild(style)
          resolveReady()
          window.parent.postMessage({ type: 'spares:ready' }, window.location.origin)
        }
      },
      selectedChanged (opts) {
        const { elems: selElems } = opts
        if (selElems.length === 0 && $id('elem_cloze_settings') != null) {
          showInput(false)
        }
        for (const elem of selElems) {
          const validNodeNames = [
            'rect',
            'circle',
            'ellipse',
            'polygon',
            'path'
          ]
          if (elem && validNodeNames.includes(elem.nodeName)) {
            const currentClozeSettings = elem.getAttribute(clozeSettingsKey) || ''
            $id('elem_cloze_settings').value = currentClozeSettings
            showInput(true)
          } else {
            showInput(false)
          }
        }
      }
    }
  }
}
