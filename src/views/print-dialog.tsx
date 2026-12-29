import { SIZES } from '../lib/print'

export const PrintDialog = () => (
  <dialog id="print" aria-labelledby="print-title">
    <form novalidate>
      <h2 id="print-title">Print this code</h2>
      <div class="pair">
        <div>
          <label for="print-size">Size of each code</label>
          <select id="print-size">{SIZES.map((size) => <option value={size} selected={size === 5}>{size} cm</option>)}</select>
        </div>
        <div>
          <label for="print-copies">Copies</label>
          <input id="print-copies" type="number" inputmode="numeric" min={1} max={500} />
        </div>
      </div>
      <p class="soft" id="print-fit" role="status"></p>
      <p class="soft">In the print window, keep the scale at 100%. You can also save as PDF there. Scan one print before you make many.</p>
      <div class="row"><button type="submit">Open print window</button><button type="button" class="quiet" data-close>Cancel</button></div>
    </form>
  </dialog>
)
