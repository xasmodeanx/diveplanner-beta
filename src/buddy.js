// JB-193–194. The photo and decoder output live only for this selection.
globalThis.BuddyPhoto = (() => {
  'use strict';
  function decode(image) {
    const {width, height, data} = image;
    const scan = pixels => jsQR(pixels, width, height, { inversionAttempts: 'dontInvert' });
    const code = scan(data);
    if (code) return code;
    // MySSI draws dots with white gutters. Join close dark dots for a second pass.
    const ink = new Uint8ClampedArray(data.length).fill(255);
    const stride = width * 4;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * stride + 4 * x;
        if (data[i] >= 60) continue;
        for (let dy = -stride; dy <= stride; dy += stride)
          for (let dx = -4; dx <= 4; dx += 4) ink.fill(0, i + dy + dx, i + dy + dx + 3);
      }
    }
    return scan(ink);
  }
  function same(a, b) {
    return a.length === b.length && a.every((byte, i) => byte === b[i]);
  }
  function verify(code, render) {
    const person = Outing.readBuddy(code?.data);
    const bytes = new TextEncoder().encode(Outing.buddyPayload(person));
    if (!same(bytes, code.binaryData)) throw Error();
    const canvas = render(person);
    const result = decode(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height));
    if (!result || !same(bytes, result.binaryData)) throw Error();
    return person;
  }
  function mount($, render, changed) {
    let generation = 0;
    let blocked = false;
    const retry = 'Couldn’t verify the new code. Try another photo, edit the details or turn off buddy sharing.';
    const picker = $('buddy-photo'), feedback = $('scan-status');
    const fields = {first:'first-name', last:'last-name', email:'mail', id:'member', pro:'professional'};
    function cancel() {
      generation++;
      picker.value = '';
      if (blocked) feedback.textContent = retry;
    }
    function reset() {
      cancel();
      blocked = false;
      feedback.textContent = '';
    }
    for (const id of [...Object.values(fields), 'add-leader', 'date', 'time', 'meet'])
      $(id).addEventListener('input', reset);
    picker.onchange = async () => {
      const file = picker.files[0];
      cancel();
      if (!file || !$('add-leader').checked) return;
      const token = generation;
      const current = () => token === generation && $('add-leader').checked && !$('plan').hidden;
      blocked = true;
      feedback.textContent = 'Reading QR code…';
      let bitmap;
      try {
        if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 12 * 1024 * 1024) throw Error();
        bitmap = await createImageBitmap(file);
        if (!current()) return;
        if (bitmap.width * bitmap.height > 24000000) throw Error();
        const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const person = verify(decode(ctx.getImageData(0, 0, canvas.width, canvas.height)), render);
        if (!current()) return;
        for (const [key,id] of Object.entries(fields)) $(id).value = person[key] || '';
        blocked = false;
        changed();
        feedback.textContent = 'QR codes match. Check the details before sharing.';
      } catch {
        if (current()) feedback.textContent = retry;
      } finally {
        bitmap?.close();
      }
    };
    return {cancel, reset, get blocked() { return blocked; }};
  }
  return {mount};
})();
