const REPORTS_ENDPOINT = 'https://script.google.com/macros/s/AKfycbwNMRXzRPwIERahV8cyLZuf3kEsLsLSiXo045j5K1847mm3uZNAt9tivcQYxn78Fny7/exec';
const activities = [
  'ส่งเสริมการย้ายสิทธิ์ประกันสังคม', 'ส่งเสริมโปรแกรมตรวจสุขภาพ', 'ส่งเสริมโปรแกรมวัคซีน',
  'ประชาสัมพันธ์สิทธิการรักษา', 'เข้าพบกลุ่มสำนักงานประกันชีวิต', 'ประชาสัมพันธ์ 6 ศูนย์ 6 โรค',
  'ส่งเสริมออกบูธประชาสัมพันธ์', 'ออกเยี่ยมลูกค้าเก่า',
  'สนับสนุนกิจกรรมส่งเสริมแผนกอื่นในโรงพยาบาล', 'ผลตอบรับทางการตลาด'
];
const feedbackChannels = [
  ['fbFacebook', 'Facebook'], ['fbLineOA', 'Line OA'], ['fbTikTok', 'TikTok'],
  ['fbMarketWalk', 'การเดินตลาด'], ['fbAgency', 'เอเจนซี่'], ['fbReferral', 'คนแนะนำ'], ['fbOther', 'อื่น ๆ']
];
const colors = ['#1976d2','#1eb980','#e45da9','#12a9c1','#f6a51c','#7156d9','#ff7a1a','#49a3d8','#8ca83b','#b456c7'];
let reports = [];
const activityFilter = document.querySelector('#activity');
const periodFilter = document.querySelector('#period');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let revealObserver = null;

function observeRevealElements(root = document) {
  if (!revealObserver) return;
  root.querySelectorAll('.scroll-reveal:not(.is-observed)').forEach(element => {
    element.classList.add('is-observed');
    revealObserver.observe(element);
  });
}

if (!prefersReducedMotion && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('reveal-enabled');
  revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -32px 0px' });
  document.querySelectorAll('main > section').forEach((section, index) => {
    section.classList.add('scroll-reveal');
    section.style.setProperty('--reveal-delay', `${index % 2 ? 90 : 0}ms`);
  });
  observeRevealElements();
}

activities.forEach((name, index) => activityFilter.insertAdjacentHTML('beforeend', `<option value="${index}">${index + 1}. ${name}</option>`));

function loadReports() {
  const callback = '__crMarketingReports_' + Date.now();
  const script = document.createElement('script');
  const timeout = setTimeout(() => finish(new Error('หมดเวลารอข้อมูล')), 12000);
  function finish(error, data) {
    clearTimeout(timeout);
    delete window[callback];
    script.remove();
    if (error) {
      document.querySelector('#load-state').textContent = 'ยังโหลดข้อมูลไม่ได้ กรุณารีเฟรชหน้านี้';
      document.querySelector('#retry-load').hidden = false;
      draw();
      return;
    }
    reports = (data || []).map(row => ({
      date: String(row.date || ''),
      category: String(row.category || ''),
      activity: activities.findIndex(name => name === row.category),
      reach: Number(row.reach || 0),
      leads: Number(row.leads || 0),
      referrals: Number(row.referrals || 0),
      success: Number(row.success || 0),
      dashboardPhotos: Array.isArray(row.dashboardPhotos) ? row.dashboardPhotos.filter(id => /^[\w-]{10,}$/.test(String(id))).slice(0, 12) : [],
      feedback: row.feedback || {}
    })).filter(row => row.activity >= 0);
    document.querySelector('#load-state').textContent = reports.length ? `${reports.length} รายงาน · ยอดรวมกิจกรรมและภาพที่อนุมัติ` : 'ยังไม่มีรายงานในระบบ';
    document.querySelector('#retry-load').hidden = true;
    draw();
  }
  window[callback] = data => finish(null, data);
  script.onerror = () => finish(new Error('โหลดข้อมูลไม่สำเร็จ'));
  script.src = `${REPORTS_ENDPOINT}?dashboard=1&callback=${callback}&_=${Date.now()}`;
  document.head.append(script);
}

function filteredReports() {
  const now = new Date();
  const period = periodFilter.value;
  return reports.filter(row => {
    if (activityFilter.value !== 'all' && row.activity !== Number(activityFilter.value)) return false;
    if (!row.date || period === 'ทั้งหมด (สะสมรวม)') return true;
    const date = new Date(`${row.date}T00:00:00`);
    if (Number.isNaN(date.getTime())) return true;
    if (period === 'เดือนนี้') return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    const start = new Date(now); start.setDate(now.getDate() - ((now.getDay() + 6) % 7)); start.setHours(0,0,0,0);
    const end = new Date(start); end.setDate(start.getDate() + 7);
    return date >= start && date < end;
  });
}

function stats(items) {
  return items.reduce((out, row) => {
    out.rounds++;
    out.reach += row.reach; out.leads += row.leads;
    out.referrals += row.referrals; out.success += row.success;
    out.byActivity[row.activity]++;
    return out;
  }, { rounds:0, reach:0, leads:0, referrals:0, success:0, byActivity:Array(10).fill(0) });
}

function draw() {
  const items = filteredReports();
  const s = stats(items);
  document.querySelector('#rounds').textContent = s.rounds;
  document.querySelector('#targets').textContent = s.reach;
  document.querySelector('#leads').textContent = s.leads;
  document.querySelector('#rate').textContent = s.reach ? (s.leads / s.reach * 100).toFixed(1) + '%' : '0%';
  document.querySelector('#feedback').textContent = s.referrals;
  document.querySelector('#summary').innerHTML = activities.map((name, i) => {
    const rows = items.filter(row => row.activity === i);
    const totalReach = rows.reduce((sum,row) => sum + row.reach, 0);
    const totalLeads = rows.reduce((sum,row) => sum + row.leads, 0);
    return `<tr><td><i class="num">${i + 1}</i>${name}</td><td>${rows.length}</td><td>${totalReach}</td><td class="lead">${totalLeads}</td></tr>`;
  }).join('');

  const max = Math.max(1, ...s.byActivity);
  document.querySelector('#bars').innerHTML = activities.slice(0,10).map((_,i) =>
    `<div class="bar-group"><div class="bar-set"><i class="bar target" style="height:${s.byActivity[i] / max * 100}%"></i></div><small>${i+1}</small></div>`
  ).join('');
  let from = 0;
  const slices = s.byActivity.map((value,i) => {
    const span = s.rounds ? value / s.rounds * 100 : 0;
    const slice = `${colors[i]} ${from}% ${from + span}%`; from += span; return slice;
  });
  document.querySelector('#donut').style.background = `conic-gradient(${slices.join(',')})`;
  document.querySelector('#total-feedback').textContent = s.rounds;
  document.querySelector('#channels').innerHTML = activities.slice(0,10).map((name,i) =>
    `<div class="channel"><span>● ${i+1}. ${name}</span><b>${s.byActivity[i]} รอบ</b><div><i style="width:${s.rounds ? s.byActivity[i]/s.rounds*100 : 0}%;background:${colors[i]}"></i></div></div>`
  ).join('');
  const feedbackTotals = feedbackChannels.map(([key, label]) => ({label, value: items.reduce((sum, row) => sum + Number(row.feedback[key] || 0), 0)}));
  const feedbackMax = Math.max(1, ...feedbackTotals.map(item => item.value));
  document.querySelector('#feedback-sources').innerHTML = feedbackTotals.map(item =>
    `<div class="source-item"><span>${escapeHtml(item.label)}</span><b>${item.value.toLocaleString()}</b><div><i style="width:${item.value / feedbackMax * 100}%"></i></div></div>`
  ).join('');
  const top = activities.slice(0,10).map((name,i) => ({name, count:s.byActivity[i]})).sort((a,b) => b.count-a.count)[0];
  document.querySelector('#insights').innerHTML = s.rounds
    ? `<div><b>กิจกรรมที่มีรายงานมากที่สุด</b><span>${top.count ? `${top.name} (${top.count} รอบ)` : 'ยังไม่มีข้อมูล'}</span></div><div><b>ยอดผู้เข้าถึงรวม</b><span>${s.reach.toLocaleString()} คน</span></div><div><b>นัดหมาย / ส่งต่อ</b><span>${s.referrals.toLocaleString()} เคส</span></div>`
    : 'ยังไม่มีข้อมูล';
  document.querySelector('#count').textContent = `${items.length} รายการ`;
  document.querySelector('#cards').innerHTML = items.slice().reverse().slice(0,12).map(row =>
    `<article class="card scroll-reveal">${row.dashboardPhotos.length ? `<div class="card-photos">${row.dashboardPhotos.slice(0,4).map(id => `<a href="https://drive.google.com/file/d/${encodeURIComponent(id)}/view" target="_blank" rel="noopener noreferrer"><img src="https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w640" alt="ภาพกิจกรรม ${escapeHtml(row.category)}" loading="lazy"></a>`).join('')}${row.dashboardPhotos.length > 4 ? `<span class="more-photos">+${row.dashboardPhotos.length - 4}</span>` : ''}</div>` : ''}<div class="content"><small>${escapeHtml(row.date || 'ไม่ระบุวันที่')}</small><h3>${escapeHtml(row.category)}</h3><footer>เข้าถึง <b>${row.reach.toLocaleString()}</b> คน <em>สนใจ ${row.leads.toLocaleString()}</em></footer></div></article>`
  ).join('') || '<p>ยังไม่มีรายงานกิจกรรม</p>';
  observeRevealElements(document.querySelector('#cards'));
}

function escapeHtml(value) { return value.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])); }
activityFilter.addEventListener('change', draw);
periodFilter.addEventListener('change', draw);
document.querySelector('#clear').onclick = () => { activityFilter.value = 'all'; periodFilter.selectedIndex = 0; draw(); };
document.querySelector('#retry-load').addEventListener('click', loadReports);
document.querySelector('#refresh-dashboard').addEventListener('click', loadReports);
loadReports();
