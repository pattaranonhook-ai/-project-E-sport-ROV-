// กำหนด ค่าคงที่ & ตัวแปรหลัก  
const STORAGE_KEY = 'rov_esport_teams_v1';
const MAX_TEAMS = 10;

// โหลดข้อมูลทีมจาก localStorage (ถ้าไม่มีให้เป็น Array ว่าง)
let registeredTeams = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let currentLogoBase64 = '';

// อ้างอิง Element หน้าจอ
const tabRegisterBtn = document.getElementById('tabRegisterBtn');
const tabDashboardBtn = document.getElementById('tabDashboardBtn');
const registerView = document.getElementById('registerView');
const dashboardView = document.getElementById('dashboardView');

const registerForm = document.getElementById('registerForm');
const statusMessage = document.getElementById('statusMessage');
const submitBtn = document.getElementById('submitBtn');

const navTeamCount = document.getElementById('navTeamCount');
const totalTeamsCount = document.getElementById('totalTeamsCount');
const quotaBadge = document.getElementById('quotaBadge');
const teamListContainer = document.getElementById('teamListContainer');

//  1. สลับหน้าจอ 2 ส่วน (REQ-01) 
function switchView(viewName) {
  if (viewName === 'register') {
    registerView.hidden = false;
    dashboardView.hidden = true;
    tabRegisterBtn.classList.add('active');
    tabDashboardBtn.classList.remove('active');
  } else {
    registerView.hidden = true;
    dashboardView.hidden = false;
    tabRegisterBtn.classList.remove('active');
    tabDashboardBtn.classList.add('active');
    renderTeams();
  }
}

tabRegisterBtn.addEventListener('click', () => switchView('register'));
tabDashboardBtn.addEventListener('click', () => switchView('dashboard'));

//  2. โหมดมืด & พรีวิวโลโก้ 
const darkModeBtn = document.getElementById('darkModeBtn');
darkModeBtn.addEventListener('click', () => {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  darkModeBtn.textContent = isDark ? '☀️ โหมดสว่าง' : '🌙 โหมดมืด';
});

const logoInput = document.getElementById('logoInput');
const logoPreview = document.getElementById('logoPreview');
const dropzoneText = document.getElementById('dropzoneText');

function resizeImageToBase64(file, maxSize = 150) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
logoInput.addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (file) {
    currentLogoBase64 = await resizeImageToBase64(file, 150);
    logoPreview.src = currentLogoBase64;
    logoPreview.hidden = false;
    dropzoneText.hidden = true;
  }
});
//  3. ฟังก์ชันแสดงแจ้งเตือน 
function showStatus(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = `status-box ${type}`;
  statusMessage.hidden = false;
}

//  4. ตรวจสอบเงื่อนไขและบันทึกข้อมูล (REQ-02) 
registerForm.addEventListener('submit', (event) => {
  event.preventDefault();

  // 1. เช็กจำนวนทีมสูงสุด 10 ทีม
  if (registeredTeams.length >= MAX_TEAMS) {
    showStatus(`❌ ปิดรับสมัครแล้ว เนื่องจากมีทีมลงทะเบียนครบ ${MAX_TEAMS} ทีมแล้ว`, 'error');
    return;
  }

  // 2. เช็กชื่อทีม
  const teamName = document.getElementById('teamName').value.trim();
  if (teamName === '') {
    showStatus('❌ กรุณากรอกชื่อทีม', 'error');
    return;
  }

  const isDuplicateTeam = registeredTeams.some(
    (team) => team.teamName.toLowerCase() === teamName.toLowerCase()
  );
  if (isDuplicateTeam) {
    showStatus(`❌ ชื่อทีม "${teamName}" ถูกใช้สมัครไปแล้ว กรุณาใช้ชื่ออื่น`, 'error');
    return;
  }

  // เตรียมตัวแปรเก็บข้อมูลเพื่อเช็กซ้ำ (ทั้งในทีมนี้ + ทีมที่สมัครไปแล้ว)
  const members = [];
  const usedStudentIds = new Set();
  const usedRoomAndNo = new Set();

  // ดึงข้อมูลของทีมเก่าที่สมัครไปแล้วมาเก็บไว้เช็กซ้ำด้วย
  registeredTeams.forEach((team) => {
    team.members.forEach((m) => {
      usedStudentIds.add(m.studentId);
      usedRoomAndNo.add(`${m.classRoom}|${m.classNo}`);
    });
  });

  // 3. วนตรวจสอบสมาชิกทั้ง 5 คน
  for (let i = 1; i <= 5; i++) {
    const fullName = document.getElementById(`name${i}`).value.trim();
    // ลบช่องว่างเผื่อพิมพ์ "ม. 4/1" ให้กลายเป็น "ม.4/1"
    const classRoom = document.getElementById(`class${i}`).value.trim().replace(/\s+/g, '');
    const classNoRaw = document.getElementById(`no${i}`).value.trim();
    const studentIdRaw = document.getElementById(`studentId${i}`).value.trim();

    if (fullName === '' || classRoom === '' || classNoRaw === '' || studentIdRaw === '') {
      showStatus(`❌ กรุณากรอกข้อมูลสมาชิกคนที่ ${i} ให้ครบทุกช่อง`, 'error');
      return;
    }

    // เช็กช่อง ชั้น (ม.a/a) -> ตัว a ต้องเป็นตัวเลข เช่น ม.4/1, ม.5/10 (ห้องซ้ำกันได้)
    if (!/^ม\.\d+\/\d+$/.test(classRoom)) {
      showStatus(
        `❌ ช่องชั้นของคนที่ ${i} (${classRoom}) ไม่ถูกต้อง: กรุณากรอกรูปแบบ ม.ตัวเลข/ตัวเลข เช่น ม.4/1`,
        'error'
      );
      return;
    }

    // เช็กช่อง เลขที่ (No.a) -> รองรับทั้ง "No.5", "No. 5" หรือ "5" โดย a ต้องเป็นตัวเลขจำนวนเต็มบวก
    const noMatch = classNoRaw.match(/^(?:no\.?\s*)?(\d+)$/i);
    if (!noMatch || Number(noMatch[1]) <= 0) {
      showStatus(
        `❌ ช่องเลขที่ของคนที่ ${i} (${classNoRaw}) ไม่ถูกต้อง: ตัว a ต้องเป็นตัวเลข เช่น No.5 หรือ 5`,
        'error'
      );
      return;
    }
    const cleanClassNo = String(Number(noMatch[1])); // แปลงเป็นเลขมาตรฐาน เช่น "05" -> "5"

    // เช็กเงื่อนไข: ถ้าอยู่ห้องเดียวกัน ห้ามเลขที่ซ้ำ
    const roomNoKey = `${classRoom}|${cleanClassNo}`;
    if (usedRoomAndNo.has(roomNoKey)) {
      showStatus(
        `❌ ข้อมูลซ้ำ: ห้อง ${classRoom} เลขที่ ${cleanClassNo} (คนที่ ${i}) มีผู้ใช้งานแล้ว (ห้องเดียวกันห้ามเลขที่ซ้ำ)`,
        'error'
      );
      return;
    }

    // เช็กช่อง Student Number -> ต้องเป็นตัวเลข 5 หลักเท่านั้น (0-9)
    if (!/^\d{5}$/.test(studentIdRaw)) {
      showStatus(
        `❌ Student Number ของคนที่ ${i} (${studentIdRaw}) ไม่ถูกต้อง: ต้องเป็นตัวเลข 5 หลักเท่านั้น`,
        'error'
      );
      return;
    }

    // เช็กเงื่อนไข: รหัสนักเรียนห้ามซ้ำ
    if (usedStudentIds.has(studentIdRaw)) {
      showStatus(
        `❌ รหัสนักเรียน ${studentIdRaw} (คนที่ ${i}) ซ้ำกับผู้สมัครคนอื่น กรุณาตรวจสอบอีกครั้ง`,
        'error'
      );
      return;
    }

    // บันทึกค่าลง Set เพื่อใช้เทียบกับสมาชิกคนถัดไป
    usedRoomAndNo.add(roomNoKey);
    usedStudentIds.add(studentIdRaw);

    members.push({
      no: i,
      fullName,
      classRoom,
      classNo: `No.${cleanClassNo}`,
      studentId: studentIdRaw
    });
  }

  // ผ่านทุกเงื่อนไข -> เพิ่มลง Array (REQ-03)
  const newTeam = {
    id: Date.now(),
    teamName,
    logo: currentLogoBase64,
    members
  };

  registeredTeams.push(newTeam);
  saveAndSync();

  // รีเซ็ตฟอร์มและแสดงสถานะสำเร็จ
  registerForm.reset();
  currentLogoBase64 = '';
  logoPreview.hidden = true;
  dropzoneText.hidden = false;

  showStatus(`✅ ลงทะเบียนทีม "${teamName}" สำเร็จ! (ทีมที่ ${registeredTeams.length}/${MAX_TEAMS})`, 'success');
});

// 5. บันทึกลง localStorage และอัปเดตหน้าเว็บ (REQ-03 & REQ-04) 
function saveAndSync() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(registeredTeams));
  } catch (error) {
    alert('⚠️ พื้นที่จัดเก็บบนเบราว์เซอร์เต็ม กรุณาลบทีมเก่าออกก่อน หรือใช้รูปโลโก้ขนาดเล็กลง');
  }
  updateQuotaUI();
  renderTeams();
}

function updateQuotaUI() {
  const count = registeredTeams.length;
  navTeamCount.textContent = count;
  totalTeamsCount.textContent = count;

  if (count >= MAX_TEAMS) {
    quotaBadge.textContent = 'เต็มแล้ว (ปิดรับสมัคร)';
    quotaBadge.className = 'badge-full';
    submitBtn.disabled = true;
    submitBtn.textContent = 'เต็มแล้ว';
  } else {
    quotaBadge.textContent = `ว่างอีก ${MAX_TEAMS - count} ทีม`;
    quotaBadge.className = 'badge-open';
    submitBtn.disabled = false;
    submitBtn.textContent = 'ส่ง';
  }
}

function renderTeams() {
  teamListContainer.innerHTML = '';

  if (registeredTeams.length === 0) {
    teamListContainer.innerHTML = `
      <div class="card-box empty-state">
        ยังไม่มีทีมลงทะเบียนในขณะนี้
      </div>
    `;
    return;
  }

  registeredTeams.forEach((team, index) => {
    const logoHtml = team.logo
      ? `<img src="${team.logo}" alt="${team.teamName}" class="team-thumb">`
      : `<div class="team-thumb" style="display:flex;align-items:center;justify-content:center;font-weight:800;">#${index + 1}</div>`;

    const membersHtml = team.members
      .map(
        (m) =>
          `<li>${m.no}. <strong>${m.fullName}</strong> — ${m.classRoom} (${m.classNo}) | รหัสนักเรียน: <strong>${m.studentId}</strong></li>`
      )
      .join('');

    const card = document.createElement('div');
    card.className = 'team-card';
    card.innerHTML = `
      <div class="team-card-header">
        <div class="team-info">
          ${logoHtml}
          <div>
            <h3>ทีมที่ ${index + 1}: ${team.teamName}</h3>
            <small style="color: var(--muted);">สมาชิกครบ 5 คน</small>
          </div>
        </div>
        <button type="button" class="btn-delete" onclick="deleteTeam(${team.id})">ลบทีม</button>
      </div>
      <ul class="member-mini-list">
        ${membersHtml}
      </ul>
    `;

    teamListContainer.appendChild(card);
  });
}

// ฟังก์ชันลบทีม (อัปเดตตัวนับและ localStorage )
window.deleteTeam = function (teamId) {
  registeredTeams = registeredTeams.filter((team) => team.id !== teamId);
  saveAndSync();
};

// โหลดข้อมูลทันทีเมื่อเปิดหน้าเว็บ
updateQuotaUI();
renderTeams();