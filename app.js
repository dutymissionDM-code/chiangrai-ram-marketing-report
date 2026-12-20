// Public report receiver URL. Do not use the private admin deployment URL here.
// The receiver must be a separate Apps Script deployment configured for form submissions.
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwNMRXzRPwIERahV8cyLZuf3kEsLsLSiXo045j5K1847mm3uZNAt9tivcQYxn78Fny7/exec";
const MAX_PHOTOS = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
let photos = [];

const form = document.querySelector('#report-form');
const message = document.querySelector('#form-message');
const preview = document.querySelector('#photo-preview');
const dateField = document.querySelector('#activity-date');
dateField.value = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });

function showMessage(text) { message.textContent = text; message.className = 'form-message error'; message.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
function renderPhotos() {
  preview.innerHTML = '';
  photos.forEach((photo, index) => {
    const item = document.createElement('div'); item.className = 'photo-item';
    item.innerHTML = `<img src="${photo.preview}" alt="ภาพกิจกรรม ${index + 1}"><button class="remove-photo" type="button" aria-label="ลบรูปที่ ${index + 1}" data-index="${index}">×</button>`;
    preview.append(item);
  });
}
function addPhotos(files) {
  if (!document.querySelector('#privacy-check').checked) return showMessage('กรุณายืนยันว่าตรวจสอบข้อมูลในภาพก่อนแนบรูป');
  for (const file of files) {
    if (photos.length >= MAX_PHOTOS) return showMessage(`แนบรูปได้สูงสุด ${MAX_PHOTOS} รูป`);
    if (!file.type.startsWith('image/')) { showMessage('รองรับเฉพาะไฟล์รูปภาพ'); continue; }
    if (file.size > MAX_FILE_SIZE) { showMessage('รูปภาพแต่ละรูปต้องมีขนาดไม่เกิน 10 MB'); continue; }
    photos.push({ file, preview: URL.createObjectURL(file) });
  }
  renderPhotos();
}
['#camera-input', '#gallery-input'].forEach(id => document.querySelector(id).addEventListener('change', event => { addPhotos(event.target.files); event.target.value = ''; }));
preview.addEventListener('click', event => { const button = event.target.closest('.remove-photo'); if (!button) return; const [removed] = photos.splice(Number(button.dataset.index), 1); URL.revokeObjectURL(removed.preview); renderPhotos(); });
function toBase64(file) { return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve({ name: file.name, type: file.type, data: reader.result }); reader.onerror = reject; reader.readAsDataURL(file); }); }
function folderLabel(isoDate) { const [year, month, day] = isoDate.split('-'); return `${day}-${month}-${String(Number(year) + 543).slice(-2)}`; }
function requestReceipt(requestId, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const callback = '__crReceipt_' + requestId.replace(/[^a-zA-Z0-9]/g, '');
    function poll() {
      const script = document.createElement('script');
      const timer = setTimeout(() => { cleanup(); if (Date.now() - started >= timeoutMs) reject(new Error('ส่งคำขอแล้ว แต่ยังยืนยันการบันทึกไม่ได้ กรุณาตรวจสอบกับผู้ดูแลก่อนส่งซ้ำ')); else setTimeout(poll, 1200); }, 9000);
      function cleanup() { clearTimeout(timer); script.remove(); }
      window[callback] = result => {
        cleanup();
        if (result && result.ok) { delete window[callback]; resolve(result); }
        else if (Date.now() - started >= timeoutMs) { delete window[callback]; reject(new Error('ยังไม่พบใบยืนยันการบันทึก กรุณาตรวจสอบกับผู้ดูแลก่อนส่งซ้ำ')); }
        else setTimeout(poll, 1200);
      };
      script.onerror = () => { cleanup(); if (Date.now() - started >= timeoutMs) { delete window[callback]; reject(new Error('ตรวจสอบผลการบันทึกไม่ได้ กรุณาติดต่อผู้ดูแลก่อนส่งซ้ำ')); } else setTimeout(poll, 1200); };
      script.src = `${APPS_SCRIPT_URL}?status=${encodeURIComponent(requestId)}&callback=${callback}&_=${Date.now()}`;
      document.head.append(script);
    }
    poll();
  });
}
form.addEventListener('submit', async event => {
  event.preventDefault(); message.className = 'form-message';
  if (!form.reportValidity()) return form.reportValidity();
  const submit = form.querySelector('[type="submit"]'); submit.disabled = true; submit.textContent = 'กำลังส่งรายงาน…';
  const data = Object.fromEntries(new FormData(form).entries());
  data.folderLabel = folderLabel(data.activityDate);
  data.requestId = (crypto.randomUUID ? crypto.randomUUID() : 'cr-' + Date.now() + '-' + Math.random().toString(36).slice(2, 14));
  data.photos = await Promise.all(photos.map(({ file }) => toBase64(file)));
  try {
    if (!APPS_SCRIPT_URL) throw new Error('ยังไม่ได้เชื่อมปลายทางสำหรับรับรายงาน');
    // Apps Script web apps do not reliably expose cross-origin response headers.
    // The request is deliberately a simple POST; the server creates the report ID.
    await fetch(APPS_SCRIPT_URL, { method: 'POST', body: JSON.stringify(data), mode: 'no-cors' });
    const receipt = await requestReceipt(data.requestId);
    document.querySelector('#success-copy').textContent = `เลขที่รายงาน ${receipt.reportId} บันทึกลงชีตและโฟลเดอร์รูป ${data.folderLabel} แล้ว`;
    document.querySelector('#success-dialog').showModal();
  } catch (error) { showMessage(error.message || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง'); }
  finally { submit.disabled = false; submit.innerHTML = 'ส่งรายงาน <span>→</span>'; }
});
document.querySelector('#new-report').addEventListener('click', () => { document.querySelector('#success-dialog').close(); form.reset(); dateField.value = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }); photos.forEach(photo => URL.revokeObjectURL(photo.preview)); photos = []; renderPhotos(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
