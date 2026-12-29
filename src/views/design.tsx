import { MAX_FRAME } from '../lib/design'
import { Icon } from './icons'

const COLOURS = [['Black', '#000000'], ['Green', '#0a6b4b'], ['Blue', '#1d4e9e'], ['Red', '#a3262e'], ['Purple', '#5b3a9b']]
const FRAME_WORDS = ['Scan me', 'Menu', 'Free WiFi']

/** The fields that src/client/design.ts reads. */
export function DesignFields() {
  return (
    <div>
      <fieldset>
        <legend>Colour</legend>
        <div class="swatches">
          {COLOURS.map(([name, dark]) => <button type="button" data-dark={dark} aria-label={name} aria-pressed="false"></button>)}
        </div>
      </fieldset>
      <div class="row">
        <label class="button quiet upload"><Icon name="plus" /> Add logo<input id="logo" type="file" accept="image/png,image/jpeg,image/webp" /></label>
        <button type="button" class="link" id="remove-logo" hidden>Remove logo</button>
      </div>
      <label for="frame">Frame text <span class="soft">(optional)</span></label>
      <input id="frame" type="text" maxlength={MAX_FRAME} autocomplete="off" placeholder="Scan me" aria-describedby="design-message" />
      <div class="words">
        {FRAME_WORDS.map((words) => <button type="button" class="quiet" data-words={words}>{words}</button>)}
        <button type="button" class="link" id="remove-frame" hidden>Remove frame</button>
      </div>
      <details>
        <summary>More colours</summary>
        <div class="pair">
          <div><label for="dark">Code colour</label><input id="dark" type="color" value="#000000" /></div>
          <div><label for="light">Background</label><input id="light" type="color" value="#ffffff" /></div>
        </div>
      </details>
      <p id="design-message" role="status"></p>
    </div>
  )
}
