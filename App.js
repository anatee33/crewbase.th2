import 'react-native-url-polyfill/auto';
import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Linking from 'expo-linking';
import { Image as ExpoImage } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { StyleSheet, Text, View, TextInput, Pressable, ScrollView, FlatList, RefreshControl, Switch, Alert, SafeAreaView, ActivityIndicator, AppState, Platform, useWindowDimensions, Modal, BackHandler, StatusBar as RNStatusBar } from 'react-native';

const SUPABASE_URL = 'https://pyrpezaxrnzktiscivnz.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB5cnBlemF4cm56a3Rpc2Npdm56Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDM2MDYsImV4cCI6MjExMTY3OTYwNn0.Si9uH8WbOlVVogjhJej7rBlM7lwHP57zdy0927xC410';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

function showAlert(title, message = '', buttons) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }
  const text = [title, message].filter(Boolean).join('\n\n');
  if (buttons && buttons.length > 1) {
    const cancelBtn = buttons.find((b) => b.style === 'cancel');
    const actionBtn = buttons.find((b) => b.style !== 'cancel');
    if (window.confirm(text)) actionBtn?.onPress?.();
    else cancelBtn?.onPress?.();
  } else {
    window.alert(text);
    buttons?.[0]?.onPress?.();
  }
}

const DEPARTMENTS = {
  'Direction': { en: 'Direction', th: 'กำกับ', list: ['Director', '1st AD', '2nd AD', 'Screenwriter / Script Writer', 'Script / Continuity', 'Creative'] },
  'Production': { en: 'Production', th: 'อำนวยการผลิต', list: ['Producer', 'Line Producer', 'Production Manager', 'Production Coordinator', 'Location Manager', 'Casting', 'PA'] },
  'Location': { en: 'Location', th: 'โลเคชั่น', list: ['Location Manager', 'Location Scout', 'Unit Manager', 'Site Coordinator'] },
  'Camera': { en: 'Camera', th: 'กล้อง', list: ['DOP', 'Camera Operator', '1st AC (Focus Puller)', '2nd AC', 'DIT', 'Steadicam / Gimbal Operator', 'Drone Pilot', 'Still / BTS Photographer', 'Slate', 'Report'] },
  'Lighting & Grip': { en: 'Lighting & Grip', th: 'ไฟ & กริป', list: ['Gaffer', 'Best Boy', 'Electrician', 'Key Grip', 'Grip'] },
  'Sound': { en: 'Sound', th: 'เสียง', list: ['Production Sound Mixer', 'Boom Operator'] },
  'Art': { en: 'Art', th: 'ศิลป์', list: ['Production Designer', 'Art Director', 'Set Dresser', 'Props Master', 'Art Assistant'] },
  'Wardrobe & MUA': { en: 'Wardrobe & MUA', th: 'คอสตูม & แต่งหน้า', list: ['Stylist', 'Wardrobe', 'Makeup Artist', 'Hair Stylist', 'SFX Makeup'] },
  'Catering & Transport': { en: 'Catering & Transport', th: 'อาหาร & ขนส่ง', list: ['Catering', 'Van Driver / Transport'] },
  'Post Production': { en: 'Post Production', th: 'โพสต์โปรดักชั่น', list: ['Editor', 'Colorist', 'VFX Artist', 'Motion Graphic', 'Sound Designer', 'Composer'] },
  'Rental Vendor': { en: 'Equipment Rental', th: 'บริษัทให้เช่าอุปกรณ์', list: ['Camera Rental', 'Lighting Rental', 'Sound Rental', 'Grip & Studio Rental', 'Generator / Truck Rental', 'Walkie Talkie Rental'] },
  'Actor': { en: 'Actor & Extra', th: 'นักแสดง & เอ็กซ์ตร้า', list: ['Lead Actor', 'Supporting Actor', 'Extra / Background', 'Stunt'] },
  'Other': { en: 'Other', th: 'อื่นๆ', list: ['Other Position'] }
};

const ENGLISH_LEVELS = [
  { key: 'None', label: 'ไม่ได้ (None)' },
  { key: 'Basic', label: 'พอได้ / สื่อสารพื้นฐาน (Basic)' },
  { key: 'Good', label: 'ดี / ทำงานร่วมกับชาวต่างชาติได้ (Good)' },
  { key: 'Fluent', label: 'คล่องแคล่ว / เจ้าของภาษา (Fluent)' }
];

const PROVINCES_MAP = {
  'กรุงเทพมหานคร': 'Bangkok', 'กระบี่': 'Krabi', 'กาญจนบุรี': 'Kanchanaburi', 'กาฬสินธุ์': 'Kalasin', 'กำแพงเพชร': 'Kamphaeng Phet',
  'ขอนแก่น': 'Khon Kaen', 'จันทบุรี': 'Chanthaburi', 'ฉะเชิงเทรา': 'Chachoengsao', 'ชลบุรี': 'Chonburi', 'ชัยนาท': 'Chai Nat',
  'ชัยภูมิ': 'Chaiyaphum', 'ชุมพร': 'Chumphon', 'ตรัง': 'Trang', 'ตราด': 'Trat', 'ตาก': 'Tak',
  'นครนายก': 'Nakhon Nayok', 'นครปฐม': 'Nakhon Pathom', 'นครพนม': 'Nakhon Phanom', 'นครราชสีมา': 'Nakhon Ratchasima', 'นครศรีธรรมราช': 'Nakhon Si Thammarat',
  'นครสวรรค์': 'Nakhon Sawan', 'นนทบุรี': 'Nonthaburi', 'นราธิวาส': 'Narathiwat', 'น่าน': 'Nan', 'บึงกาฬ': 'Bueng Kan',
  'บุรีรัมย์': 'Buri Ram', 'ปทุมธานี': 'Pathum Thani', 'ประจวบคีรีขันธ์': 'Prachuap Khiri Khan', 'ปราจีนบุรี': 'Prachin Buri', 'ปัตตานี': 'Pattani',
  'พระนครศรีอยุธยา': 'Ayutthaya', 'พะเยา': 'Phayao', 'พังงา': 'Phang Nga', 'พัทลุง': 'Phatthalung', 'พิจิตร': 'Phichit',
  'พิษณุโลก': 'Phitsanulok', 'ภูเก็ต': 'Phuket', 'มหาสารคาม': 'Maha Sarakham', 'มุกดาหาร': 'Mukdahan', 'ยะลา': 'Yala',
  'ยโสธร': 'Yasothon', 'ระนอง': 'Ranong', 'ระยอง': 'Rayong', 'ราชบุรี': 'Ratchaburi', 'ร้อยเอ็ด': 'Roi Et',
  'ลพบุรี': 'Lopburi', 'ลำปาง': 'Lampang', 'ลำพูน': 'Lamphun', 'ศรีสะเกษ': 'Sisaket', 'สกลนคร': 'Sakon Nakhon',
  'สงขลา': 'Songkhla', 'สตูล': 'Satun', 'สมุทรปราการ': 'Samut Prakan', 'สมุทรสงคราม': 'Samut Songkhram', 'สมุทรสาคร': 'Samut Sakhon',
  'สระบุรี': 'Saraburi', 'สระแก้ว': 'Sa Kaeo', 'สิงห์บุรี': 'Sing Buri', 'สุพรรณบุรี': 'Suphan Buri', 'สุราษฎร์ธานี': 'Surat Thani',
  'สุรินทร์': 'Surin', 'สุโขทัย': 'Sukhothai', 'หนองคาย': 'Nong Khai', 'หนองบัวลำภู': 'Nong Bua Lam Phu', 'อำนาจเจริญ': 'Amnat Charoen',
  'อุดรธานี': 'Udon Thani', 'อุตรดิตถ์': 'Uttaradit', 'อุทัยธานี': 'Uthai Thani', 'อุบลราชธานี': 'Ubon Ratchathani', 'อ่างทอง': 'Ang Thong',
  'เชียงราย': 'Chiang Rai', 'เชียงใหม่': 'Chiang Mai', 'เพชรบุรี': 'Phetchaburi', 'เพชรบูรณ์': 'Phetchabun', 'เลย': 'Loei',
  'แพร่': 'Phrae', 'แม่ฮ่องสอน': 'Mae Hong Son', 'ทั่วไทย / ต่างประเทศ': 'Thailand / International'
};

const PROVINCES = Object.keys(PROVINCES_MAP);
const DESC_MAX = 800;
const AVATAR_MARKER = '/storage/v1/object/public/avatars/';

// Avatar thumbnails are stored at this size (square). Keep in sync with migrate-avatars.mjs.
const AVATAR_SIZE = 64;
const AVATAR_QUALITY = 0.7;

const pathFromPublicUrl = (url) => {
  const i = url ? url.indexOf(AVATAR_MARKER) : -1;
  return i >= 0 ? decodeURIComponent(url.slice(i + AVATAR_MARKER.length).split('?')[0]) : null;
};

const T = {
  en: {
    subtitle: 'ตลาดนัดคนกอง', myProfile: 'Profile', login: 'Login',
    search: 'Search name, skills, position...',
    allDepts: 'All Depts', allProvinces: 'All Provinces', allEng: 'All Eng Skills', allPos: 'All Positions', found: 'Found', crewMembers: 'people',
    exp: 'Exp', yrs: 'yrs', rate: 'Rate', province: 'Province', favoritesTab: '★ Favorites',
    selectDept: 'Department:', filterPos: 'Position:', mainPos: 'Position (Select multiple):', noneSelected: 'None',
    customPosPlaceholder: 'Enter custom position...', uploadPhoto: 'Upload Photo',
    namePlaceholder: 'Full name (Thai/Nick) *',
    engNamePlaceholder: 'English Name (e.g. John Doe)',
    engSkillLabel: 'English Communication Skill:', engSkillShort: 'English',
    experienceYears: 'Experience (Years)', dailyRate: 'Daily Rate (e.g. 1500-2000)', pickProvince: 'Province:',
    phoneOpt: 'Phone', emailOpt: 'Email - Optional', lineId: 'Line ID', skills: 'Skills',
    description: 'About', descriptionPlaceholder: 'About you / work history / portfolio links (https://...) - shown on profile page only',
    saveProfile: 'Save', updateProfile: 'Update', saving: 'Saving...', backHome: '← Back',
    editProfile: 'Edit Profile', cancelEdit: 'Cancel',
    consentText: 'I consent to display my professional profile on crewbase.th (PDPA).',
    hideProfile: 'Hide profile temporarily',
    loggedInAs: 'Logged in as', logout: 'Log out', deleteProfile: 'Delete profile',
    confirmDelete: 'Delete permanently?', cancel: 'Cancel', del: 'Delete',
    loginTitle: 'Log in', signupTitle: 'Sign up', email: 'Email', password: 'Password',
    toSignup: "Create account", toLogin: 'Log in',
    authInvalid: 'Please enter valid email & password.',
    checkEmail: 'Please check your email to confirm.',
    alert: 'Notice', nameRequired: 'Please enter your name.', consentRequired: 'Please accept PDPA consent.',
    messageRequired: 'Please enter a message.', notFound: 'Not found',
    favSave: 'Save', favSaved: 'Saved',
    saved: 'Saved successfully!', loadFail: 'Load failed', yourProfile: '(Your profile)',
    feedbackTitle: 'Feedback', feedbackDesc: 'Send us your thoughts or bug report.',
    feedbackName: 'Name (Optional)', feedbackContact: 'Contact (Optional)',
    feedbackMsg: 'Message *', sendFeedback: 'Send', feedbackSuccess: 'Thank you for your feedback!',
    policyTitle: 'Terms & Privacy Policy', tapToClose: 'Tap anywhere to close',
        uploadFail: 'Photo upload failed. Please try again.',
    positionRequired: 'Please select at least one position.'
  },
  th: {
    subtitle: 'ตลาดนัดคนกอง', myProfile: 'โปรไฟล์', login: 'เข้าสู่ระบบ',
    search: 'ค้นหา ชื่อ, ทักษะ, ตำแหน่ง...',
    allDepts: 'ทุกแผนก', allProvinces: 'ทุกจังหวัด', allEng: 'ทุกระดับภาษาอังกฤษ', allPos: 'ทุกตำแหน่ง', found: 'พบ', crewMembers: 'คน',
    exp: 'ประสบการณ์', yrs: 'ปี', rate: 'เรทค่าตัว', province: 'จังหวัด', favoritesTab: '★ คนโปรด',
    selectDept: 'เลือกแผนก:', filterPos: 'ตำแหน่ง:', mainPos: 'ตำแหน่ง (เลือกได้มากกว่า 1):', noneSelected: 'ยังไม่เลือก',
    customPosPlaceholder: 'ระบุตำแหน่งอื่นๆ...', uploadPhoto: 'อัปโหลดรูปภาพ',
    namePlaceholder: 'ชื่อ - นามสกุล (หรือชื่อเล่น) *',
    engNamePlaceholder: 'ชื่อภาษาอังกฤษ (เช่น John Doe) - ไม่บังคับ',
    engSkillLabel: 'ทักษะภาษาอังกฤษ:', engSkillShort: 'ภาษาอังกฤษ',
    experienceYears: 'ประสบการณ์ (ปี)', dailyRate: 'เรทค่าตัวต่อวัน (เช่น 1500-2000 หรือ ตามตกลง)', pickProvince: 'จังหวัด:',
    phoneOpt: 'เบอร์โทร', emailOpt: 'อีเมล - ไม่บังคับ', lineId: 'Line ID', skills: 'ทักษะ',
    description: 'รายละเอียดเพิ่มเติม', descriptionPlaceholder: 'แนะนำตัว / ผลงาน / วางลิงก์ผลงานได้ (https://...) - แสดงเฉพาะในหน้าโปรไฟล์',
    saveProfile: 'บันทึก', updateProfile: 'อัปเดต', saving: 'กำลังบันทึก...', backHome: '← กลับ',
    editProfile: 'แก้ไขโปรไฟล์', cancelEdit: 'ยกเลิก',
    consentText: 'ยินยอมให้แสดงโปรไฟล์บนระบบ (ตามกฎหมาย PDPA)',
    hideProfile: 'ซ่อนโปรไฟล์ชั่วคราว',
    loggedInAs: 'เข้าสู่ระบบด้วย', logout: 'ออกจากระบบ', deleteProfile: 'ลบโปรไฟล์',
    confirmDelete: 'ต้องการลบโปรไฟล์ใช่หรือไม่?', cancel: 'ยกเลิก', del: 'ลบ',
    loginTitle: 'เข้าสู่ระบบ', signupTitle: 'สมัครสมาชิก', email: 'อีเมล', password: 'รหัสผ่าน',
    toSignup: 'สมัครสมาชิก', toLogin: 'เข้าสู่ระบบ',
    authInvalid: 'กรุณากรอกอีเมลและรหัสผ่านให้ถูกต้อง',
    checkEmail: 'กรุณายืนยันตัวตนผ่านอีเมล',
    alert: 'แจ้งเตือน', nameRequired: 'กรุณากรอกชื่อ', consentRequired: 'กรุณายอมรับเงื่อนไข PDPA',
    messageRequired: 'กรุณากรอกข้อความ', notFound: 'ไม่พบข้อมูล',
    favSave: 'บันทึก', favSaved: 'บันทึกแล้ว',
    saved: 'บันทึกสำเร็จ', loadFail: 'โหลดไม่สำเร็จ', yourProfile: '(โปรไฟล์ของคุณ)',
    feedbackTitle: 'ข้อเสนอแนะ', feedbackDesc: 'แจ้งปัญหาหรือแนะนำติชม',
    feedbackName: 'ชื่อ (ไม่บังคับ)', feedbackContact: 'ช่องทางติดต่อ (ไม่บังคับ)',
    feedbackMsg: 'ข้อความ *', sendFeedback: 'ส่งข้อความ', feedbackSuccess: 'ส่งข้อความเรียบร้อย ขอบคุณครับ',
    policyTitle: 'เงื่อนไขและนโยบายความเป็นส่วนตัว', tapToClose: 'แตะที่ใดก็ได้เพื่อปิด',
        uploadFail: 'อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    positionRequired: 'กรุณาเลือกตำแหน่งอย่างน้อย 1 ตำแหน่ง'
  }
};

// ---------- helpers ----------
const KNOWN_POSITIONS = new Set(Object.values(DEPARTMENTS).flatMap((d) => d.list));

// First department that contains the position (used only to pick a starting department when editing).
const deptKeyOf = (pos) => Object.keys(DEPARTMENTS).find((k) => DEPARTMENTS[k].list.includes(pos)) ?? 'Other';

// A position can belong to several departments (e.g. Location Manager), so filter by membership, not by first match.
const deptHas = (dept, pos) =>
  DEPARTMENTS[dept].list.includes(pos) || (dept === 'Other' && !KNOWN_POSITIONS.has(pos));

const fmtMoney = (n, lang) => {
  if (!n) return lang === 'th' ? 'ตามตกลง' : 'Negotiable';
  if (!isNaN(Number(n))) return `${Number(n).toLocaleString('th-TH')} ฿`;
  return n;
};
const fmtProvince = (p, lang) => lang === 'en' ? (PROVINCES_MAP[p] || p) : p;

// Alphabetical: Thai names first, then English (A-Z), then anything else.
// Leading Thai vowels (เ แ โ ไ ใ) are ignored, as in a Thai dictionary.
const nameSortKey = (name) => (name || '').trim().toLowerCase().replace(/^[\u0E40-\u0E44]+/, '');
const nameGroup = (key) => (/^[\u0E01-\u0E4F]/.test(key) ? 0 : /^[a-z]/.test(key) ? 1 : 2);
const compareNames = (a, b) => {
  const ka = nameSortKey(a);
  const kb = nameSortKey(b);
  const ga = nameGroup(ka);
  const gb = nameGroup(kb);
  if (ga !== gb) return ga - gb;
  return ka < kb ? -1 : ka > kb ? 1 : 0;
};

// Link detection for the description box. ASCII-only URL characters, so Thai text right after a link is not swallowed.
const URL_RE = /((?:https?:\/\/|www\.)[A-Za-z0-9\-._~:\/?#[\]@!$&'()*+,;=%]+)/g;

function trimUrl(raw) {
  let url = raw;
  let tail = '';
  while (url.length) {
    const ch = url[url.length - 1];
    const open = (url.match(/\(/g) || []).length;
    const close = (url.match(/\)/g) || []).length;
    if (/[.,;:!?'"\]]/.test(ch) || (ch === ')' && close > open)) {
      tail = ch + tail;
      url = url.slice(0, -1);
    } else break;
  }
  return [url, tail];
}

const openLink = (href) => Linking.openURL(href).catch(() => showAlert('Link', href));

const MINIMAL_THEMES = {
  light: { bg: '#ffffff', panel: '#ffffff', cardBg: '#f4f4f4', line: '#111111', text: '#111111', muted: '#666666', accent: '#111111', primary: '#111111', danger: '#ff3b30', isDark: false },
  dark: { bg: '#000000', panel: '#000000', cardBg: '#181818', line: '#333333', text: '#ffffff', muted: '#888888', accent: '#ffffff', primary: '#ffffff', danger: '#ff453a', isDark: true }
};

const MAX_W = 960;
function useLayout() {
  const { width } = useWindowDimensions();
  const sidePad = width < 600 ? 16 : width < 1024 ? 28 : 40;
  const gutter = Math.max(sidePad, (width - MAX_W) / 2 + sidePad);
  return { gutter };
}

// ---------- shared components ----------
function SelectionModal({ visible, title, data, selected, onSelect, onClose, C }) {
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 }}
      >
        {/* Pressable ว่างๆ กันไม่ให้แตะในกล่องแล้วปิดโดยไม่ตั้งใจ */}
        <Pressable
          onPress={() => {}}
          style={{ backgroundColor: C.panel, borderColor: C.line, borderWidth: 1, width: '100%', maxWidth: 450, maxHeight: height * 0.8, padding: 20 }}
        >
          <View style={[s.row, { justifyContent: 'space-between', marginBottom: 16 }]}>
            <Text style={[s.h1, { color: C.text }]}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Text style={{ color: C.text, fontWeight: '700', fontSize: 16 }}>✕</Text>
            </Pressable>
          </View>
          <ScrollView>
            {data.map((item) => {
              const isActive = selected === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => { onSelect(item.key); onClose(); }}
                  style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: isActive ? C.text : 'transparent', paddingHorizontal: 8 }}
                >
                  <Text style={{ color: isActive ? C.bg : C.text, fontWeight: isActive ? '600' : '400', fontSize: 14 }}>{item.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// The stored photo is only AVATAR_SIZE px, so the preview is capped at 2x that to avoid a badly blurred enlargement.
function ImagePreview({ uri, onClose, C, hint }) {
  const { width, height } = useWindowDimensions();
  const size = Math.max(AVATAR_SIZE, Math.min(AVATAR_SIZE * 2, width - 64, height - 200));
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <View style={{ backgroundColor: C.panel, padding: 6, borderWidth: 1, borderColor: C.line, borderRadius: 8 }}>
          <ExpoImage source={{ uri }} style={{ width: size, height: size, borderRadius: 4 }} contentFit="cover" cachePolicy="memory-disk" />
        </View>
        <Text style={{ color: '#ffffff', fontSize: 12, marginTop: 12, letterSpacing: 0.5 }}>{hint}</Text>
      </Pressable>
    </Modal>
  );
}

function DescriptionBox({ label, text, C }) {
  if (!text) return null;
  const parts = text.split(URL_RE); // odd indexes are the matched links
  return (
    <View style={{ maxWidth: 460, alignSelf: 'center', width: '100%', marginTop: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.cardBg, padding: 16, borderRadius: 4 }}>
      <Text style={{ color: C.muted, fontSize: 12, fontWeight: '600', marginBottom: 6, letterSpacing: 0.5 }}>{label}</Text>
      <Text style={{ color: C.text, fontSize: 13, lineHeight: 20 }}>
        {parts.map((part, i) => {
          if (i % 2 === 0) return part;
          const [url, tail] = trimUrl(part);
          if (!/[A-Za-z0-9]/.test(url.replace(/^(https?:\/\/|www\.)/i, ''))) return part;
          const href = /^www\./i.test(url) ? `https://${url}` : url;
          return (
            <React.Fragment key={i}>
              <Text style={{ color: '#ff7a00', textDecorationLine: 'underline' }} onPress={() => openLink(href)}>{url}</Text>
              {tail}
            </React.Fragment>
          );
        })}
      </Text>
    </View>
  );
}

function Avatar({ uri, name, size, C, placeholder }) {
  const style = { width: size, height: size, borderRadius: size / 2, alignSelf: 'center', borderWidth: 1, borderColor: C.line };
  if (uri) return <ExpoImage source={{ uri }} style={style} contentFit="cover" cachePolicy="memory-disk" recyclingKey={uri} transition={150} />;
  return (
    <View style={[style, { backgroundColor: C.panel, justifyContent: 'center', alignItems: 'center' }]}>
      <Text style={{ color: C.text, fontWeight: '600', fontSize: size / 3 }}>{placeholder || (name ? name[0] : '?')}</Text>
    </View>
  );
}

// Used by both the detail screen and the "my profile" screen.
function ProfileCard({ p, lang, C, isMine, onAvatarPress }) {
  const t = T[lang];
  const line = (label, value) => (
    <Text style={[s.detail, { color: C.muted, fontSize: 12, marginBottom: 5 }]}>{label}: <Text style={{ color: C.text }}>{value}</Text></Text>
  );
  return (
    <View style={[s.card, { borderColor: C.line, backgroundColor: C.cardBg, position: 'relative', overflow: 'hidden', padding: 16, maxWidth: 460, alignSelf: 'center', width: '100%', borderRadius: 4 }]}>
      <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, justifyContent: 'center', alignItems: 'center', opacity: 0.08, zIndex: 0 }}>
        <Text style={{ fontSize: 24, fontWeight: '900', color: '#ff7a00', letterSpacing: 3, textAlign: 'center' }}>CREWBASE.TH</Text>
        <Text style={{ fontSize: 12, fontWeight: '600', color: '#ff7a00', letterSpacing: 2, marginTop: 2, textAlign: 'center' }}>ตลาดนัดคนกอง</Text>
      </View>
      <View style={[s.row, { position: 'relative', zIndex: 1, alignItems: 'center' }]}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          {line(t.exp, `${p.experience || 0} ${t.yrs}`)}
          {line(t.rate, fmtMoney(p.rate, lang))}
          {!!p.province && line(t.province, fmtProvince(p.province, lang))}
          {!!p.phone && line(t.phoneOpt, p.phone)}
          {!!p.email && line(t.email, p.email)}
          {!!p.line_id && line(t.lineId, p.line_id)}
          {!!p.english_skill && p.english_skill !== 'None' && line(t.engSkillShort, p.english_skill)}
          {!!p.skills && line(t.skills, p.skills)}
        </View>
        <View style={{ width: 110, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: C.line, paddingLeft: 10 }}>
          <Pressable onPress={onAvatarPress}>
            <Avatar uri={p.avatar} name={p.name} size={50} C={C} />
          </Pressable>
          <Text style={[s.h1, { color: C.text, textAlign: 'center', marginTop: 6, fontSize: 14 }]}>{p.name || '-'}{p.nickname ? ` (${p.nickname})` : ''}</Text>
          {!!p.english_name && <Text style={{ color: C.muted, fontSize: 10, textAlign: 'center', fontWeight: '500' }}>{p.english_name}</Text>}
          {isMine && <Text style={{ color: C.muted, textAlign: 'center', fontSize: 10, letterSpacing: 0.3, marginBottom: 2 }}>{t.yourProfile}</Text>}
          <Text style={{ color: C.muted, fontSize: 10, textAlign: 'center', fontWeight: '500', marginTop: 2 }} numberOfLines={2}>{p.positionsText || '-'}</Text>
        </View>
      </View>
    </View>
  );
}

function MinimalChip({ label, active, onPress, C }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, { borderColor: C.line }, active && { backgroundColor: C.text }]}>
      <Text style={[s.chipText, { color: C.text }, active && { color: C.bg }]}>{label}</Text>
    </Pressable>
  );
}

function DropdownBtn({ label, onPress, C, active }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, { borderColor: C.line, flexDirection: 'row', alignItems: 'center' }, active && { backgroundColor: C.text }]}>
      <Text style={[s.chipText, { color: C.text }, active && { color: C.bg }]}>{label} ▾</Text>
    </Pressable>
  );
}

// ---------- App ----------
export default function App() {
  const [lang, setLang] = useState('th');
  const [darkMode, setDarkMode] = useState(false);
  const [screen, setScreen] = useState('home');
  const [selectedId, setSelectedId] = useState(null);
  const [session, setSession] = useState(null);

  const [crew, setCrew] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [showOnlyFavs, setShowOnlyFavs] = useState(false);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('');
  const [pos, setPos] = useState('');
  const [provFilter, setProvFilter] = useState('');
  const [engFilter, setEngFilter] = useState('');
  const [modalType, setModalType] = useState(null);

  const t = T[lang];
  const C = darkMode ? MINIMAL_THEMES.dark : MINIMAL_THEMES.light;
  const L = useLayout();

  const screenRef = useRef(screen);
  screenRef.current = screen;

  // Scroll position of the home list, restored when you come back from another screen.
  const prevScreenRef = useRef('home');
  const savedWindowY = useRef(0); // web: the whole page scrolls
  const listRef = useRef(null);
  const listOffset = useRef(0); // native / inner-scroll layouts

  useEffect(() => {
    if (Platform.OS === 'web') document.title = 'Crewbase.th | ตลาดนัดคนกอง';
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => setSession(newSession));
    loadCrew();
    loadFavorites();
    return () => sub.subscription.unsubscribe();
  }, []);

  // Android hardware back button / browser back button: go to the home screen instead of leaving the app.
  useEffect(() => {
    const back = () => {
      const cur = screenRef.current;
      if (cur === 'home') return false;
      setScreen('home');
      if (cur === 'me') loadCrew();
      return true;
    };
    if (Platform.OS === 'android') {
      const sub = BackHandler.addEventListener('hardwareBackPress', back);
      return () => sub.remove();
    }
    if (Platform.OS === 'web') {
      const onPop = () => { back(); };
      window.addEventListener('popstate', onPop);
      return () => window.removeEventListener('popstate', onPop);
    }
  }, []);

  const go = (name) => {
    if (Platform.OS === 'web') {
      if (screenRef.current === 'home') savedWindowY.current = window.scrollY || 0;
      if (name !== 'home') window.history.pushState({ screen: name }, '');
    }
    setScreen(name);
  };

  // Back on the home screen: put the list back where it was.
  useLayoutEffect(() => {
    if (screen === 'home' && prevScreenRef.current !== 'home') {
      if (Platform.OS === 'web') window.scrollTo(0, savedWindowY.current);
      listRef.current?.scrollToOffset?.({ offset: listOffset.current, animated: false });
    }
    prevScreenRef.current = screen;
  }, [screen]);

  // Loads every visible profile. Supabase returns at most 1000 rows per request, so page through.
  async function loadCrew() {
    setLoading(true);
    try {
      const PAGE = 500;
      let all = [];
      let failed = false;
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('crew_profiles')
          .select('*')
          .eq('is_hidden', false)
          .order('id')
          .range(from, from + PAGE - 1);
        if (error) {
          showAlert(t.loadFail, `${error.code || ''}\n${error.message}`);
          failed = true;
          break;
        }
        all = all.concat(data || []);
        if (!data || data.length < PAGE) break;
      }
      if (!failed) {
        all.sort((a, b) => compareNames(a.name, b.name) || String(a.id).localeCompare(String(b.id)));
        setCrew(all);
      }
    } catch (e) {
      showAlert('Exception Error', e.message);
    }
    setLoading(false);
  }

  async function loadFavorites() {
    try {
      const saved = await AsyncStorage.getItem('crew_favorites');
      if (saved) setFavorites(JSON.parse(saved));
    } catch (e) {}
  }

  function toggleFavorite(id) {
    setFavorites((prev) => {
      const updated = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      AsyncStorage.setItem('crew_favorites', JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  }

  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return crew.filter((p) => {
      if (showOnlyFavs && !favorites.includes(p.id)) return false;
      const positions = [p.position, ...(p.other_positions ?? [])].filter(Boolean);
      if (dept && !positions.some((x) => deptHas(dept, x))) return false;
      if (pos && !positions.includes(pos)) return false;
      if (provFilter && p.province !== provFilter) return false;
      if (engFilter && p.english_skill !== engFilter) return false;
      if (words.length) {
        const hay = [p.name, p.english_name, p.nickname, ...positions, p.skills, p.province].join(' ').toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
  }, [crew, favorites, showOnlyFavs, q, dept, pos, provFilter, engFilter]);

  const goHome = () => setScreen('home');
  const goHomeAndRefresh = () => { setScreen('home'); loadCrew(); };

  // The home screen stays mounted (just hidden) while another screen is open,
  // so the list and its filters are still there when you come back.
  let overlay = null;
  if (screen === 'auth') overlay = <AuthScreen lang={lang} C={C} onBack={goHome} onDone={goHomeAndRefresh} />;
  else if (screen === 'me' && session) overlay = <MeScreen lang={lang} C={C} session={session} onBack={goHomeAndRefresh} />;
  else if (screen === 'feedback') overlay = <FeedbackScreen lang={lang} C={C} session={session} onBack={goHome} />;
  else if (screen === 'detail' && selectedId) overlay = <DetailScreen lang={lang} C={C} id={selectedId} crew={crew} favorites={favorites} toggleFavorite={toggleFavorite} session={session} onBack={goHome} />;

  const provinceList = [{ key: '', label: t.allProvinces }, ...PROVINCES.map(p => ({ key: p, label: lang === 'en' ? PROVINCES_MAP[p] : p }))];
  const engList = [{ key: '', label: t.allEng }, ...ENGLISH_LEVELS];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
    {overlay && <View style={{ flex: 1 }}>{overlay}</View>}
    <View style={{ flex: 1, display: overlay ? 'none' : 'flex' }}>
    <SafeAreaView style={[s.container, { backgroundColor: C.bg }]}>
      <StatusBar style={C.isDark ? 'light' : 'dark'} />
      <View style={[s.header, { backgroundColor: C.panel, borderBottomColor: C.line, paddingHorizontal: L.gutter }]}>
        <View style={s.headerInner}>
          <View>
            <Text style={[s.h1, { color: '#ff7a00' }]}>
              CREWBASE<Text style={{ color: C.text, fontWeight: '300' }}>.TH</Text>
              <Text style={{ color: '#ff7a00', fontSize: 10, fontWeight: '600' }}> beta</Text>
            </Text>
            <Text style={{ color: C.muted, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase' }}>{t.subtitle}</Text>
          </View>
          <View style={s.row}>
            <Pressable onPress={() => go('feedback')} style={[s.iconBtn, { borderColor: C.line, marginRight: 4 }]}>
              <Text style={{ color: C.text }}>💬</Text>
            </Pressable>
            <Pressable onPress={() => setDarkMode(!darkMode)} style={[s.iconBtn, { borderColor: C.line }]}>
              <Text style={{ color: C.text }}>{darkMode ? '○' : '●'}</Text>
            </Pressable>
            <Pressable onPress={() => setLang(lang === 'th' ? 'en' : 'th')} style={[s.iconBtn, { borderColor: C.line, marginLeft: 4 }]}>
              <Text style={{ color: C.text, fontWeight: '700', fontSize: 11 }}>{lang === 'th' ? 'EN' : 'TH'}</Text>
            </Pressable>
            <Pressable onPress={() => go(session ? 'me' : 'auth')} style={[s.profileBtn, { backgroundColor: C.text, marginLeft: 8 }]}>
              <Text style={{ color: C.bg, fontWeight: '600', fontSize: 12 }}>{session ? t.myProfile : t.login}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <FlatList
        ref={listRef}
        onScroll={(e) => { if (screenRef.current === 'home') listOffset.current = e.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={16}
        data={list}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: L.gutter, maxWidth: MAX_W + (L.gutter * 2), alignSelf: 'center', width: '100%' }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadCrew} tintColor={C.text} />}
        ListHeaderComponent={
          <View>
            <TextInput value={q} onChangeText={setQ} placeholder={t.search} placeholderTextColor={C.muted} style={[s.input, { borderColor: C.line, color: C.text, marginBottom: 12 }]} />

            <View style={[s.row, { flexWrap: 'wrap', marginBottom: 12 }]}>
              <DropdownBtn label={provFilter ? (lang === 'en' ? PROVINCES_MAP[provFilter] : provFilter) : t.allProvinces} onPress={() => setModalType('province')} C={C} active={!!provFilter} />
              <DropdownBtn label={engFilter ? ENGLISH_LEVELS.find(l => l.key === engFilter)?.label : t.allEng} onPress={() => setModalType('eng')} C={C} active={!!engFilter} />
              <MinimalChip label={t.favoritesTab} active={showOnlyFavs} onPress={() => setShowOnlyFavs(!showOnlyFavs)} C={C} />
            </View>

            <Text style={{ color: C.muted, fontSize: 12, marginBottom: 4 }}>{t.selectDept}</Text>
            <View style={[s.wrap, { marginBottom: 12, backgroundColor: C.cardBg, padding: 10, borderWidth: 1, borderColor: C.line, borderRadius: 4 }]}>
              {Object.keys(DEPARTMENTS).map((d) => (
                <MinimalChip key={d} label={DEPARTMENTS[d][lang]} active={dept === d} onPress={() => { setDept(dept === d ? '' : d); setPos(''); }} C={C} />
              ))}
              <MinimalChip label={t.allDepts} active={!dept} onPress={() => { setDept(''); setPos(''); }} C={C} />
            </View>

            {!!dept && (
              <>
                <Text style={{ color: C.muted, fontSize: 12, marginBottom: 4 }}>{t.filterPos}</Text>
                <View style={[s.wrap, { marginBottom: 12, backgroundColor: C.cardBg, padding: 10, borderWidth: 1, borderColor: C.line, borderRadius: 4 }]}>
                  <MinimalChip label={t.allPos} active={!pos} onPress={() => setPos('')} C={C} />
                  {DEPARTMENTS[dept].list.map((p) => (
                    <MinimalChip key={p} label={p} active={pos === p} onPress={() => setPos(pos === p ? '' : p)} C={C} />
                  ))}
                </View>
              </>
            )}

            <Text style={{ color: C.muted, fontSize: 12, marginBottom: 12, letterSpacing: 0.5 }}>{t.found} {list.length} {t.crewMembers}</Text>
          </View>
        }
        renderItem={({ item: p }) => {
          const isFav = favorites.includes(p.id);
          const allPositions = [p.position, ...(p.other_positions || [])].filter(Boolean).join(', ');
          return (
            <Pressable style={[s.card, { borderColor: C.line, backgroundColor: C.cardBg }]} onPress={() => { setSelectedId(p.id); go('detail'); }}>
              <View style={[s.row, { alignItems: 'flex-start' }]}>
                <Avatar uri={p.avatar} name={p.name} size={44} C={C} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={[s.row, { justifyContent: 'space-between' }]}>
                    <View style={[s.row, { flex: 1, marginRight: 8 }]}>
                      <Text style={{ color: C.text, fontWeight: '600', fontSize: 15 }} numberOfLines={1}>
                        {p.name} {p.english_name ? `(${p.english_name})` : ''}
                      </Text>
                      <Pressable onPress={(e) => { e.stopPropagation?.(); toggleFavorite(p.id); }} style={{ paddingLeft: 6 }}>
                        <Text style={{ fontSize: 18, color: isFav ? '#ffcc00' : C.muted }}>{isFav ? '★' : '☆'}</Text>
                      </Pressable>
                    </View>
                  </View>
                  <Text style={{ color: C.muted, fontSize: 13, marginTop: 2, fontWeight: '400' }} numberOfLines={1}>{allPositions || '-'}</Text>
                  {!!p.skills && <Text style={{ color: C.text, fontSize: 12, marginTop: 4, fontWeight: '500' }} numberOfLines={1}>{t.skills}: {p.skills}</Text>}
                  <Text style={{ color: C.muted, fontSize: 11, marginTop: 6, letterSpacing: 0.3 }} numberOfLines={1}>{t.exp}: {p.experience || 0} {t.yrs} / {fmtProvince(p.province, lang)} / {fmtMoney(p.rate, lang)}</Text>
                </View>
              </View>
            </Pressable>
          );
        }}
      />

      <SelectionModal visible={modalType === 'province'} title={t.pickProvince} data={provinceList} selected={provFilter} onSelect={setProvFilter} onClose={() => setModalType(null)} C={C} />
      <SelectionModal visible={modalType === 'eng'} title={t.engSkillLabel} data={engList} selected={engFilter} onSelect={setEngFilter} onClose={() => setModalType(null)} C={C} />
    </SafeAreaView>
    </View>
    </View>
  );
}

function PolicyScreen({ lang, C, onBack }) {
  const t = T[lang];
  const L = useLayout();
  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.bg }]}>
      <View style={[s.header, { backgroundColor: C.panel, borderBottomColor: C.line, paddingHorizontal: L.gutter }]}>
        <View style={s.headerInner}>
          <Text style={[s.h1, { color: C.text, flex: 1 }]} numberOfLines={1}>{t.policyTitle}</Text>
          <Pressable onPress={onBack}><Text style={{ color: C.text, fontWeight: '600' }}>{t.backHome}</Text></Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: L.gutter, maxWidth: MAX_W + (L.gutter * 2), alignSelf: 'center', width: '100%' }}>
        <Text style={{ color: C.text, fontWeight: '700', fontSize: 15, marginBottom: 8 }}>1. เงื่อนไขการใช้งาน (Terms of Service)</Text>
        <Text style={{ color: C.muted, fontSize: 13, marginBottom: 16, lineHeight: 20 }}>
          แอปพลิเคชัน Crewbase.th เป็นเพียงสื่อกลางในการเชื่อมโยงข้อมูลระหว่างผู้หางานในวงการบันเทิงและผู้ว่าจ้าง ทางแพลตฟอร์มไม่มีส่วนเกี่ยวข้องกับการตกลงค่าจ้าง สัญญาจ้าง หรือข้อพิพาทใดๆ ที่เกิดขึ้นระหว่างผู้ใช้งานทั้งสองฝ่าย ผู้ใช้งานต้องใช้วิจารณญาณและตรวจสอบความถูกต้องด้วยตนเอง
        </Text>
        <Text style={{ color: C.text, fontWeight: '700', fontSize: 15, marginBottom: 8 }}>2. นโยบายความเป็นส่วนตัว (Privacy Policy & PDPA)</Text>
        <Text style={{ color: C.muted, fontSize: 13, marginBottom: 16, lineHeight: 20 }}>
          เรามีความเคารพและให้ความสำคัญต่อความเป็นส่วนตัวของท่าน ข้อมูลส่วนบุคคลที่ท่านกรอก (เช่น ชื่อ, เบอร์โทร, อีเมล, รูปถ่าย และข้อมูลการทำงาน) จะถูกจัดเก็บและแสดงผลบนแพลตฟอร์มเพื่อประโยชน์ในการติดต่อประสานงานหางานเท่านั้น ท่านสามารถแก้ไขหรือลบโปรไฟล์ของท่านได้ตลอดเวลาผ่านทางเมนูโปรไฟล์
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function FeedbackScreen({ lang, C, session, onBack }) {
  const t = T[lang];
  const L = useLayout();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  async function send() {
    if (!message.trim()) { showAlert(t.alert, t.messageRequired); return; }
    setSending(true);
    try {
      const { error } = await supabase.from('feedback').insert([{
        user_id: session ? session.user.id : null,
        name: name.trim() || null,
        contact: contact.trim() || null,
        message: message.trim()
      }]);
      if (error) throw error;
      showAlert(t.alert, t.feedbackSuccess, [{ text: 'OK', onPress: onBack }]);
    } catch (e) {
      showAlert('Error', e.message);
    } finally {
      setSending(false);
    }
  }

  const inputStyle = [s.input, { borderColor: C.line, color: C.text, marginBottom: 12 }];

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.bg }]}>
      <View style={[s.header, { backgroundColor: C.panel, borderBottomColor: C.line, paddingHorizontal: L.gutter }]}>
        <View style={s.headerInner}>
          <Text style={[s.h1, { color: C.text }]}>{t.feedbackTitle}</Text>
          <Pressable onPress={onBack}><Text style={{ color: C.text, fontWeight: '600' }}>{t.backHome}</Text></Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: L.gutter, maxWidth: MAX_W + (L.gutter * 2), alignSelf: 'center', width: '100%' }} keyboardShouldPersistTaps="handled">
        <TextInput placeholder={t.feedbackName} placeholderTextColor={C.muted} value={name} onChangeText={setName} style={inputStyle} />
        <TextInput placeholder={t.feedbackContact} placeholderTextColor={C.muted} value={contact} onChangeText={setContact} style={inputStyle} />
        <TextInput placeholder={t.feedbackMsg} placeholderTextColor={C.muted} value={message} onChangeText={setMessage} multiline numberOfLines={5} style={[inputStyle, { height: 120, textAlignVertical: 'top' }]} />
        <Pressable style={[s.btn, { backgroundColor: C.text, marginTop: 10 }]} onPress={send} disabled={sending}>
          <Text style={[s.btnText, { color: C.bg }]}>{sending ? t.saving : t.sendFeedback}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function AuthScreen({ lang, C, onBack, onDone }) {
  const t = T[lang];
  const L = useLayout();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    const e = email.trim().toLowerCase();
    if (!e.includes('@') || password.length < 6) {
      showAlert(t.alert, t.authInvalid);
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email: e, password });
        if (error) throw error;
        if (!data.session) {
          showAlert(t.alert, t.checkEmail);
          setMode('login');
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: e, password });
        if (error) throw error;
      }
      onDone();
    } catch (err) {
      showAlert('Error', err.message);
    } finally {
      setBusy(false);
    }
  }

  const inputStyle = [s.input, { borderColor: C.line, color: C.text, marginBottom: 12 }];

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.bg }]}>
      <View style={[s.header, { backgroundColor: C.panel, borderBottomColor: C.line, paddingHorizontal: L.gutter }]}>
        <View style={s.headerInner}>
          <Text style={[s.h1, { color: C.text }]}>{mode === 'login' ? t.loginTitle : t.signupTitle}</Text>
          <Pressable onPress={onBack}><Text style={{ color: C.text, fontWeight: '600' }}>{t.backHome}</Text></Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: L.gutter, maxWidth: MAX_W + (L.gutter * 2), alignSelf: 'center', width: '100%' }} keyboardShouldPersistTaps="handled">
        <TextInput placeholder={t.email} placeholderTextColor={C.muted} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" style={inputStyle} />
        <TextInput placeholder={t.password} placeholderTextColor={C.muted} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" style={inputStyle} />
        <Pressable style={[s.btn, { backgroundColor: C.text, marginTop: 6 }]} onPress={submit} disabled={busy}>
          <Text style={[s.btnText, { color: C.bg }]}>{busy ? t.saving : (mode === 'login' ? t.loginTitle : t.signupTitle)}</Text>
        </Pressable>
        <Pressable onPress={() => setMode(mode === 'login' ? 'signup' : 'login')} style={{ alignItems: 'center', marginTop: 12 }}>
          <Text style={{ color: C.text, fontWeight: '500', fontSize: 13, textDecorationLine: 'underline' }}>{mode === 'login' ? t.toSignup : t.toLogin}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const EMPTY_FORM = { name: '', english_name: '', english_skill: 'None', experience: '', rate: '', province: '', phone: '', email: '', line_id: '', skills: '', description: '', avatar: '' };

function MeScreen({ lang, C, session, onBack }) {
  const t = T[lang];
  const L = useLayout();
  const userId = session.user.id;
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [profileId, setProfileId] = useState(null);
  const [f, setF] = useState(EMPTY_FORM);
  const [savedAvatar, setSavedAvatar] = useState('');
  const [avatarDims, setAvatarDims] = useState(null);
  const [dept, setDept] = useState('Direction');
  const [selectedPositions, setSelectedPositions] = useState([]); // positions from the standard lists
  const [customPos, setCustomPos] = useState(''); // free-text position (Other department)
  const [consent, setConsent] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const [showPolicy, setShowPolicy] = useState(false);
  const [modalType, setModalType] = useState(null);

  const up = (key) => (value) => setF((prev) => ({ ...prev, [key]: value }));

  useEffect(() => { loadMine(); }, []);

  async function loadMine() {
    setLoadingProfile(true);
    const { data, error } = await supabase.from('crew_profiles').select('*').eq('user_id', userId).maybeSingle();
    if (error) showAlert(t.loadFail, error.message);
    if (data) {
      const allPos = [data.position, ...(data.other_positions || [])].filter(Boolean);
      const known = allPos.filter((x) => KNOWN_POSITIONS.has(x) && x !== 'Other Position');
      const custom = allPos.find((x) => !KNOWN_POSITIONS.has(x) || x === 'Other Position') || '';
      setProfileId(data.id);
      setDept(allPos.length ? deptKeyOf(allPos[0]) : 'Direction');
      setSelectedPositions(known);
      setCustomPos(custom);
      setF({
        name: data.name || '',
        english_name: data.english_name || '',
        english_skill: data.english_skill || 'None',
        experience: data.experience ? String(data.experience) : '',
        rate: data.rate || '',
        province: data.province || '',
        phone: data.phone || '',
        email: data.email || '',
        line_id: data.line_id || '',
        skills: data.skills || '',
        description: data.description || '',
        avatar: data.avatar || '',
      });
      setSavedAvatar(data.avatar || '');
      setAvatarDims(null);
      setHidden(!!data.is_hidden);
      setConsent(true);
    } else if (!error) {
      setIsEditing(true);
    }
    setLoadingProfile(false);
  }

  async function pickImage() {
    if (!isEditing) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled) {
        const a = result.assets[0];
        up('avatar')(a.uri);
        setAvatarDims(a.width && a.height ? { w: a.width, h: a.height } : null);
      }
    } catch (e) {
      showAlert('Error', e.message);
    }
  }

  // Center-crop to a square (if needed) and shrink to AVATAR_SIZE x AVATAR_SIZE JPEG.
  async function makeThumb(uri, dims) {
    const actions = [];
    if (dims) {
      if (dims.w !== dims.h) {
        const side = Math.min(dims.w, dims.h);
        actions.push({ crop: { originX: Math.floor((dims.w - side) / 2), originY: Math.floor((dims.h - side) / 2), width: side, height: side } });
      }
      actions.push({ resize: { width: AVATAR_SIZE, height: AVATAR_SIZE } });
    } else {
      actions.push({ resize: { width: AVATAR_SIZE } });
    }
    return ImageManipulator.manipulateAsync(uri, actions, { compress: AVATAR_QUALITY, format: ImageManipulator.SaveFormat.JPEG });
  }

  // Returns { url, path }. path is only set when a new file was uploaded.
  async function uploadAvatar(uri, dims) {
    if (!uri || uri.startsWith('http')) return { url: uri, path: null };
    try {
      const thumb = await makeThumb(uri, dims);
      const arrayBuffer = await fetch(thumb.uri).then((r) => r.arrayBuffer());
      const fileName = `${userId}/${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, arrayBuffer, {
        contentType: 'image/jpeg',
        cacheControl: '31536000',
        upsert: true
      });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
      return { url: data.publicUrl, path: fileName };
    } catch (e) {
      throw new Error(`${t.uploadFail}\n${e.message}`);
    }
  }

  async function save() {
    if (!f.name.trim()) { showAlert(t.alert, t.nameRequired); return; }
    if (![...selectedPositions, customPos.trim()].some(Boolean)) { showAlert(t.alert, t.positionRequired); return; }
    if (!consent) { showAlert(t.alert, t.consentRequired); return; }

    setSaving(true);
    let uploadedPath = null;
    let committed = false;
    try {
      const uploaded = await uploadAvatar(f.avatar, avatarDims);
      const avatarUrl = uploaded.url;
      uploadedPath = uploaded.path;

      const finalPositions = [...new Set([...selectedPositions, customPos.trim()].filter(Boolean))];

      const payload = {
        user_id: userId,
        name: f.name.trim(),
        english_name: f.english_name ? f.english_name.trim() : null,
        english_skill: f.english_skill || 'None',
        position: finalPositions[0] || null,
        other_positions: finalPositions.slice(1),
        experience: parseInt(f.experience) || 0,
        rate: f.rate ? f.rate.trim() : null,
        province: f.province || null,
        phone: f.phone || null,
        email: f.email || null,
        line_id: f.line_id || null,
        skills: f.skills || null,
        description: f.description ? f.description.trim() : null,
        avatar: avatarUrl || null,
        is_hidden: hidden,
        updated_at: new Date().toISOString(),
      };

      const { error } = profileId
        ? await supabase.from('crew_profiles').update(payload).eq('id', profileId)
        : await supabase.from('crew_profiles').insert([payload]);

      if (error) { showAlert('Supabase Error', `${error.code || ''}\n${error.message}`); return; }
      committed = true;

      if (savedAvatar && savedAvatar !== avatarUrl) {
        const oldPath = pathFromPublicUrl(savedAvatar);
        if (oldPath) await supabase.storage.from('avatars').remove([oldPath]).catch(() => {});
      }

      setIsEditing(false);
      await loadMine();
    } catch (e) {
      showAlert('Exception Error', e.message);
    } finally {
      // The DB save failed after the photo was uploaded: don't leave an orphan file behind.
      if (uploadedPath && !committed) {
        await supabase.storage.from('avatars').remove([uploadedPath]).catch(() => {});
      }
      setSaving(false);
    }
  }

  function confirmDelete() {
    showAlert(t.deleteProfile, t.confirmDelete, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.del, style: 'destructive', onPress: async () => {
          const { error } = await supabase.from('crew_profiles').delete().eq('id', profileId);
          if (error) { showAlert('Supabase Error', error.message); return; }
          const oldPath = pathFromPublicUrl(savedAvatar);
          if (oldPath) await supabase.storage.from('avatars').remove([oldPath]).catch(() => {});
          onBack();
        }
      },
    ]);
  }

  async function logout() {
    await supabase.auth.signOut();
    onBack();
  }

  function cancelEdit() {
    if (profileId) {
      setIsEditing(false);
      loadMine(); // discard unsaved changes (including a newly picked photo)
    } else {
      onBack();
    }
  }

  const inputStyle = [s.input, { borderColor: C.line, color: C.text, marginBottom: 12 }];

  if (loadingProfile) {
    return (
      <SafeAreaView style={[s.container, { backgroundColor: C.bg, justifyContent: 'center' }]}>
        <ActivityIndicator size="small" color={C.text} />
      </SafeAreaView>
    );
  }

  const provinceListMe = PROVINCES.map(p => ({ key: p, label: lang === 'en' ? PROVINCES_MAP[p] : p }));
  const engListMe = ENGLISH_LEVELS;
  const allPosDisplay = [...selectedPositions, customPos.trim()].filter(Boolean).join(', ');

  if (!isEditing) {
    return (
      <SafeAreaView style={[s.container, { backgroundColor: C.bg }]}>
        <View style={[s.header, { backgroundColor: C.panel, borderBottomColor: C.line, paddingHorizontal: L.gutter }]}>
          <View style={s.headerInner}>
            <Text style={[s.h1, { color: C.text, flex: 1 }]} numberOfLines={1}>{t.myProfile}</Text>
            <Pressable onPress={onBack}><Text style={{ color: C.text, fontWeight: '600' }}>{t.backHome}</Text></Pressable>
          </View>
        </View>
        <ScrollView contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: L.gutter, maxWidth: MAX_W + (L.gutter * 2), alignSelf: 'center', width: '100%' }}>
          <ProfileCard
            p={{ ...f, positionsText: allPosDisplay }}
            lang={lang}
            C={C}
            onAvatarPress={() => { if (f.avatar) setPreview(f.avatar); }}
          />

          <DescriptionBox label={t.description} text={f.description} C={C} />

          <View style={{ maxWidth: 460, alignSelf: 'center', width: '100%' }}>
            <Pressable style={[s.btn, { backgroundColor: C.text, marginTop: 16 }]} onPress={() => setIsEditing(true)}>
              <Text style={[s.btnText, { color: C.bg }]}>{t.editProfile}</Text>
            </Pressable>
            <Pressable onPress={() => setShowPolicy(true)} style={{ alignItems: 'center', marginTop: 8, marginBottom: 8 }}>
              <Text style={{ color: C.muted, fontSize: 12, textDecorationLine: 'underline' }}>{t.policyTitle}</Text>
            </Pressable>
            <Pressable style={[s.btn, { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.line, marginTop: 4, marginBottom: 16 }]} onPress={logout}>
              <Text style={[s.btnText, { color: C.text }]}>{t.logout}</Text>
            </Pressable>
            <Text style={{ color: C.muted, fontSize: 11, textAlign: 'center', letterSpacing: 0.5 }}>{t.loggedInAs} {session.user.email}</Text>
          </View>
        </ScrollView>

        <ImagePreview uri={preview} onClose={() => setPreview(null)} C={C} hint={t.tapToClose} />
        <Modal visible={showPolicy} animationType="slide" onRequestClose={() => setShowPolicy(false)}>
          <PolicyScreen lang={lang} C={C} onBack={() => setShowPolicy(false)} />
        </Modal>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.bg }]}>
      <View style={[s.header, { backgroundColor: C.panel, borderBottomColor: C.line, paddingHorizontal: L.gutter }]}>
        <View style={s.headerInner}>
          <Text style={[s.h1, { color: C.text, flex: 1 }]} numberOfLines={1}>{t.editProfile}</Text>
          <Pressable onPress={cancelEdit}>
            <Text style={{ color: C.muted, fontWeight: '600' }}>{t.cancelEdit}</Text>
          </Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: L.gutter, maxWidth: MAX_W + (L.gutter * 2), alignSelf: 'center', width: '100%' }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={pickImage}>
          <Avatar uri={f.avatar} name={f.name} size={AVATAR_SIZE} C={C} placeholder="+" />
        </Pressable>
        <Pressable onPress={pickImage} style={[s.uploadBtn, { borderColor: C.line, alignSelf: 'center', marginBottom: 16 }]}>
          <Text style={{ color: C.text, fontSize: 11, letterSpacing: 0.5 }}>{t.uploadPhoto}</Text>
        </Pressable>

        <TextInput placeholder={t.namePlaceholder} placeholderTextColor={C.muted} value={f.name} onChangeText={up('name')} style={inputStyle} />
        <TextInput placeholder={t.engNamePlaceholder} placeholderTextColor={C.muted} value={f.english_name} onChangeText={up('english_name')} style={inputStyle} />

        <Text style={{ color: C.muted, fontSize: 12, marginBottom: 6, letterSpacing: 0.5 }}>{t.engSkillLabel}</Text>
        <View style={{ marginBottom: 12 }}>
          <DropdownBtn label={f.english_skill ? ENGLISH_LEVELS.find(l => l.key === f.english_skill)?.label : '-'} onPress={() => setModalType('engMe')} C={C} active={true} />
        </View>

        <Text style={{ color: C.muted, fontSize: 12, marginBottom: 6, letterSpacing: 0.5 }}>{t.selectDept}</Text>
        <View style={[s.wrap, { marginBottom: 12 }]}>
          {Object.keys(DEPARTMENTS).map(d => (
            <MinimalChip key={d} label={DEPARTMENTS[d][lang]} active={dept === d} onPress={() => setDept(d)} C={C} />
          ))}
        </View>

        <Text style={{ color: C.muted, fontSize: 12, marginBottom: 6, letterSpacing: 0.5 }}>
          {t.mainPos} <Text style={{ color: C.text, fontWeight: '600' }}>{allPosDisplay || t.noneSelected}</Text>
        </Text>

        {dept === 'Other' ? (
          <TextInput placeholder={t.customPosPlaceholder} placeholderTextColor={C.muted} value={customPos} onChangeText={setCustomPos} style={inputStyle} />
        ) : (
          <View style={[s.wrap, { marginBottom: 12 }]}>
            {DEPARTMENTS[dept].list.map(p => {
              const active = selectedPositions.includes(p);
              return (
                <MinimalChip key={p} label={p} active={active} onPress={() => {
                  if (active) setSelectedPositions(selectedPositions.filter(x => x !== p));
                  else setSelectedPositions([...selectedPositions, p]);
                }} C={C} />
              );
            })}
          </View>
        )}

        <TextInput placeholder={t.experienceYears} placeholderTextColor={C.muted} keyboardType="numeric" value={f.experience} onChangeText={up('experience')} style={inputStyle} />
        <TextInput placeholder={t.dailyRate} placeholderTextColor={C.muted} value={f.rate} onChangeText={up('rate')} style={inputStyle} />

        <Text style={{ color: C.muted, fontSize: 12, marginBottom: 6, letterSpacing: 0.5 }}>{t.pickProvince}</Text>
        <View style={{ marginBottom: 12 }}>
          <DropdownBtn label={f.province ? (lang === 'en' ? PROVINCES_MAP[f.province] : f.province) : t.pickProvince} onPress={() => setModalType('provMe')} C={C} active={!!f.province} />
        </View>

        <TextInput placeholder={t.phoneOpt} placeholderTextColor={C.muted} keyboardType="phone-pad" value={f.phone} onChangeText={up('phone')} style={inputStyle} />
        <TextInput placeholder={t.emailOpt} placeholderTextColor={C.muted} keyboardType="email-address" autoCapitalize="none" value={f.email} onChangeText={up('email')} style={inputStyle} />
        <TextInput placeholder={t.lineId} placeholderTextColor={C.muted} value={f.line_id} onChangeText={up('line_id')} style={inputStyle} />
        <TextInput placeholder={t.skills} placeholderTextColor={C.muted} value={f.skills} onChangeText={up('skills')} style={inputStyle} />

        <TextInput
          placeholder={t.descriptionPlaceholder}
          placeholderTextColor={C.muted}
          value={f.description}
          onChangeText={(v) => up('description')(v.slice(0, DESC_MAX))}
          multiline
          numberOfLines={5}
          maxLength={DESC_MAX}
          autoCapitalize="none"
          style={[inputStyle, { height: 120, textAlignVertical: 'top', marginBottom: 4 }]}
        />
        <Text style={{ color: C.muted, fontSize: 11, textAlign: 'right', marginBottom: 12 }}>{(f.description || '').length}/{DESC_MAX}</Text>

        <View style={[s.row, { marginVertical: 12 }]}>
          <Switch value={hidden} onValueChange={setHidden} trackColor={{ false: C.line, true: C.text }} />
          <Text style={{ color: C.muted, flex: 1, marginLeft: 10, fontSize: 12 }}>{t.hideProfile}</Text>
        </View>

        <View style={[s.row, { marginVertical: 12 }]}>
          <Switch value={consent} onValueChange={setConsent} trackColor={{ false: C.line, true: C.text }} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={{ color: C.muted, fontSize: 12 }}>{t.consentText}</Text>
            <Pressable onPress={() => setShowPolicy(true)} style={{ marginTop: 2 }}>
              <Text style={{ color: C.text, fontSize: 11, textDecorationLine: 'underline' }}>{t.policyTitle}</Text>
            </Pressable>
          </View>
        </View>

        <Pressable style={[s.btn, { backgroundColor: C.text, marginTop: 12 }]} onPress={save} disabled={saving}>
          <Text style={[s.btnText, { color: C.bg }]}>{saving ? t.saving : t.updateProfile}</Text>
        </Pressable>

        {!!profileId && (
          <Pressable style={[s.btn, { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.danger, marginTop: 8 }]} onPress={confirmDelete}>
            <Text style={[s.btnText, { color: C.danger }]}>{t.deleteProfile}</Text>
          </Pressable>
        )}
      </ScrollView>

      <SelectionModal visible={modalType === 'engMe'} title={t.engSkillLabel} data={engListMe} selected={f.english_skill} onSelect={up('english_skill')} onClose={() => setModalType(null)} C={C} />
      <SelectionModal visible={modalType === 'provMe'} title={t.pickProvince} data={provinceListMe} selected={f.province} onSelect={up('province')} onClose={() => setModalType(null)} C={C} />
      <Modal visible={showPolicy} animationType="slide" onRequestClose={() => setShowPolicy(false)}>
        <PolicyScreen lang={lang} C={C} onBack={() => setShowPolicy(false)} />
      </Modal>
    </SafeAreaView>
  );
}

function DetailScreen({ lang, C, id, crew, favorites, toggleFavorite, session, onBack }) {
  const p = crew.find(item => item.id === id);
  const t = T[lang];
  const L = useLayout();
  const [preview, setPreview] = useState(null);

  if (!p) return (
    <SafeAreaView style={[s.container, { backgroundColor: C.bg }]}>
      <Pressable onPress={onBack} style={{ paddingVertical: 16, paddingHorizontal: L.gutter }}><Text style={{ color: C.text, fontWeight: '600' }}>{t.backHome}</Text></Pressable>
      <Text style={{ color: C.muted, textAlign: 'center', marginTop: 50 }}>{t.notFound}</Text>
    </SafeAreaView>
  );

  const isMine = session && p.user_id === session.user.id;
  const isFav = favorites.includes(p.id);
  const allPosDisplay = [p.position, ...(p.other_positions || [])].filter(Boolean).join(', ');

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.bg }]}>
      <View style={[s.header, { backgroundColor: C.panel, borderBottomColor: C.line, paddingHorizontal: L.gutter }]}>
        <View style={s.headerInner}>
          <Text style={[s.h1, { color: C.text, flex: 1 }]} numberOfLines={1}>{p.name}</Text>
          <Pressable onPress={onBack}><Text style={{ color: C.text, fontWeight: '600' }}>{t.backHome}</Text></Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: L.gutter, maxWidth: MAX_W + (L.gutter * 2), alignSelf: 'center', width: '100%' }}>
        <View style={[s.row, { justifyContent: 'space-between', marginBottom: 20, maxWidth: 460, alignSelf: 'center', width: '100%' }]}>
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => toggleFavorite(p.id)} style={[s.row, { borderWidth: 1, borderColor: C.line, paddingHorizontal: 10, paddingVertical: 4 }]}>
            <Text style={{ fontSize: 14, marginRight: 4, color: isFav ? '#ffcc00' : C.text }}>{isFav ? '★' : '☆'}</Text>
            <Text style={{ color: C.text, fontWeight: '500', fontSize: 12 }}>{isFav ? t.favSaved : t.favSave}</Text>
          </Pressable>
        </View>

        <ProfileCard
          p={{ ...p, positionsText: allPosDisplay }}
          lang={lang}
          C={C}
          isMine={isMine}
          onAvatarPress={() => { if (p.avatar) setPreview(p.avatar); }}
        />

        <DescriptionBox label={t.description} text={p.description} C={C} />
      </ScrollView>

      <ImagePreview uri={preview} onClose={() => setPreview(null)} C={C} hint={t.tapToClose} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  // Android: react-native's SafeAreaView adds no top inset, so pad for the status bar manually.
  container: { flex: 1, paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 0) : 0 },
  header: { borderBottomWidth: 1 },
  headerInner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, maxWidth: MAX_W, alignSelf: 'center', width: '100%' },
  h1: { fontSize: 16, fontWeight: '700', letterSpacing: 1 },
  input: { borderWidth: 1, borderRadius: 0, padding: 12, fontSize: 14, width: '100%' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, marginRight: 6, marginBottom: 6 },
  chipText: { fontSize: 12, fontWeight: '500', letterSpacing: 0.3 },
  card: { borderWidth: 1, padding: 16, marginBottom: 12, maxWidth: MAX_W, alignSelf: 'center', width: '100%' },
  uploadBtn: { paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1 },
  btn: { padding: 14, alignItems: 'center', width: '100%', marginBottom: 12, borderWidth: 1, borderColor: 'transparent' },
  btnText: { fontWeight: '600', fontSize: 14, letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  detail: { fontSize: 13, marginBottom: 8, letterSpacing: 0.3 },
  iconBtn: { paddingHorizontal: 8, paddingVertical: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  profileBtn: { paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center', justifyContent: 'center' }
});
