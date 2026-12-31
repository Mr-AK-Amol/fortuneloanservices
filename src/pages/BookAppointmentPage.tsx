import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { amountToWords } from '../amountToWords';
import './BookAppointmentPage.css';

const APPOINTMENT_PREFILL_KEY = 'flsAppointmentPrefill';
const WHATSAPP_NUMBER = '919028346900';
const MINIMUM_LOAN_AMOUNT = 100_000;
const appointmentQuickAlertTimers = new Map<string, number>();

const loanCategories = [
  'Salaried Person',
  'Business Owner / Self-Employed',
  'Professional',
  'Government Scheme',
  'Other',
];

const loanTypes = [
  { value: 'Home Loan', label: '🏠 Home Loan' },
  { value: 'Home Loan Balance Transfer', label: '🔄 Home Loan Balance Transfer' },
  { value: 'Top-Up Home Loan', label: '⬆️ Top-Up Home Loan' },
  { value: 'Mortgage Loan', label: '🏢 Mortgage Loan' },
  { value: 'Salaried Personal Loan', label: '👤 Salaried Personal Loan' },
  { value: 'Unsecured Business Loan', label: '💼 Unsecured Business Loan' },
  { value: 'Working Capital Loan', label: '💰 Working Capital Loan' },
  { value: 'MSME Loan', label: '🏭 MSME Loan' },
  { value: 'Vehicle & Car Loan', label: '🚗 Vehicle & Car Loan' },
  { value: 'Commercial Vehicle Loan', label: '🚚 Commercial Vehicle Loan' },
  { value: 'Project Finance', label: '📊 Project Finance' },
  { value: 'Industrial Property Loan', label: '🏗️ Industrial Property Loan' },
  { value: 'Loan Against Property', label: '🏘️ Loan Against Property' },
  { value: 'Machinery Loan', label: '⚙️ Machinery Loan' },
  { value: 'Equipment Finance', label: '🛠️ Equipment Finance' },
  { value: 'Startup Loan', label: '🚀 Startup Loan' },
  { value: 'Doctor Loan', label: '🩺 Doctor Loan' },
  { value: 'Professional Loan', label: '👨‍💼 Professional Loan' },
  { value: 'Construction Loan', label: '🏗️ Construction Loan' },
  { value: 'Equity Funding', label: '🤝 Equity Funding' },
  { value: 'CC / OD Loan', label: '🏦 CC / OD Loan' },
  { value: 'Private Funding', label: '🤝 Private Funding' },
  { value: 'Solar Loan', label: '☀️ Solar Loan' },
  { value: 'Other', label: '📋 Other (mention in notes)' },
];

type AppointmentValues = {
  consultationMode: string;
  clientLocation: string;
  fullName: string;
  mobile: string;
  email: string;
  applicationId: string;
  loanCategory: string;
  companyName: string;
  businessFirmName: string;
  loanType: string;
  loanAmount: string;
  state: string;
  city: string;
  pinCode: string;
  language: string;
  appointmentDate: string;
  appointmentTime: string;
  notes: string;
};

type AppointmentField =
  | 'fullName'
  | 'mobile'
  | 'email'
  | 'loanCategory'
  | 'companyName'
  | 'businessFirmName'
  | 'loanType'
  | 'loanAmount'
  | 'state'
  | 'city'
  | 'pinCode'
  | 'language'
  | 'appointmentDate'
  | 'appointmentTime';
type AppointmentErrors = Partial<Record<AppointmentField | 'clientLocation' | 'authorization', string>>;

type AppointmentPrefill = Partial<AppointmentValues>;

type AppointmentSlot = {
  value: string;
  label: string;
  startMinutes: number;
};

const emptyValues: AppointmentValues = {
  consultationMode: 'Phone Call',
  clientLocation: '',
  fullName: '',
  mobile: '',
  email: '',
  applicationId: '',
  loanCategory: '',
  companyName: '',
  businessFirmName: '',
  loanType: '',
  loanAmount: '',
  state: '',
  city: '',
  pinCode: '',
  language: '',
  appointmentDate: '',
  appointmentTime: '',
  notes: '',
};

const appointmentFields: AppointmentField[] = [
  'fullName',
  'mobile',
  'email',
  'loanCategory',
  'loanType',
  'loanAmount',
  'state',
  'city',
  'pinCode',
  'language',
  'appointmentDate',
  'appointmentTime',
];

function readAppointmentPrefill(): AppointmentPrefill {
  try {
    const saved = window.sessionStorage.getItem(APPOINTMENT_PREFILL_KEY);
    if (!saved) return {};

    const parsed: unknown = JSON.parse(saved);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};

    return Object.fromEntries(
      Object.entries(parsed).filter(([, value]) => typeof value === 'string'),
    ) as AppointmentPrefill;
  } catch (error) {
    console.error('Unable to read saved appointment details:', error);
    return {};
  }
}

function normalizeLoanCategory(value: string | undefined): string {
  if (!value) return '';
  if (/salaried/i.test(value)) return 'Salaried Person';
  if (/business|self.employed/i.test(value)) return 'Business Owner / Self-Employed';
  if (/professional/i.test(value)) return 'Professional';
  if (/government/i.test(value)) return 'Government Scheme';
  return loanCategories.includes(value) ? value : 'Other';
}

function normalizeLoanType(value: string | undefined): string {
  if (!value) return '';
  const normalized = value.replace(/^[^\w]+/, '').trim();
  if (/^Balance Transfer$/i.test(normalized)) return 'Home Loan Balance Transfer';
  return loanTypes.some((loanType) => loanType.value === normalized) ? normalized : '';
}

function getTodayInIndia(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function getCurrentMinutesInIndia(): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return Number(values.hour) * 60 + Number(values.minute);
}

function formatTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const hour12 = hour % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
}

function formatAppointmentDate(value: string): string {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00Z`));
}

function createTimeSlots(date: string): AppointmentSlot[] {
  if (!date) return [];

  const isToday = date === getTodayInIndia();
  const earliestAllowed = getCurrentMinutesInIndia() + 30;
  const slots: AppointmentSlot[] = [];

  for (let startMinutes = 10 * 60; startMinutes < 22 * 60; startMinutes += 30) {
    if (isToday && startMinutes <= earliestAllowed) continue;
    const endMinutes = startMinutes + 30;
    const start = formatTime(startMinutes);
    const end = formatTime(endMinutes);
    slots.push({
      value: `${start} - ${end}`,
      label: `${start.replace(/^0/, '')} – ${end.replace(/^0/, '')}`,
      startMinutes,
    });
  }

  return slots;
}

function getFieldError(
  field: AppointmentField,
  values: AppointmentValues,
  slots: AppointmentSlot[],
  today: string,
): string {
  const value = String(values[field] || '').trim();

  switch (field) {
    case 'fullName':
      return value.length >= 2 ? '' : 'Enter your full name.';
    case 'mobile':
      return /^[6-9]\d{9}$/.test(value) ? '' : 'Enter a valid 10-digit Indian mobile number.';
    case 'email':
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : 'Enter a valid email address.';
    case 'loanCategory':
      return value ? '' : 'Select your loan category.';
    case 'companyName':
      return value.length >= 2 ? '' : 'Enter your company name.';
    case 'businessFirmName':
      return value.length >= 2 ? '' : 'Enter your business or firm name.';
    case 'loanType':
      return value ? '' : 'Enter your loan type.';
    case 'loanAmount': {
      const amount = Number(value.replace(/[₹,\s]/g, ''));
      return Number.isFinite(amount) && amount >= MINIMUM_LOAN_AMOUNT
        ? ''
        : 'The required loan amount must be at least ₹1,00,000.';
    }
    case 'state':
      return value ? '' : 'Enter your state.';
    case 'city':
      return value ? '' : 'Enter your city or district.';
    case 'pinCode':
      return /^[1-9]\d{5}$/.test(value) ? '' : 'Enter a valid 6-digit Indian PIN code.';
    case 'language':
      return ['Hindi', 'English', 'Marathi'].includes(value) ? '' : 'Select Hindi, English, or Marathi.';
    case 'appointmentDate':
      return value && value >= today ? '' : 'Choose today or a future date.';
    case 'appointmentTime':
      return slots.some((slot) => slot.value === value)
        ? ''
        : 'Select a future 30-minute time preference.';
    default:
      return '';
  }
}

function buildWhatsAppMessage(values: AppointmentValues): string {
  return [
    'FORTUNE LOAN SERVICES',
    'NEW APPOINTMENT REQUEST',
    '',
    `Customer Name: ${values.fullName}`,
    `Mobile Number: ${values.mobile}`,
    `Email: ${values.email}`,
    `Application ID: ${values.applicationId || 'Not provided'}`,
    `Loan Category: ${values.loanCategory}`,
    ...(values.loanCategory === 'Salaried Person'
      ? [`Company Name: ${values.companyName}`]
      : [`Business / Firm Name: ${values.businessFirmName}`]),
    `Loan Type: ${values.loanType}`,
    `Required Loan Amount: ₹${Number(values.loanAmount).toLocaleString('en-IN')}`,
    `State: ${values.state}`,
    `City / District: ${values.city}`,
    `PIN Code: ${values.pinCode}`,
    `Preferred Language: ${values.language}`,
    `Appointment Date: ${formatAppointmentDate(values.appointmentDate)}`,
    `Appointment Time: ${values.appointmentTime} (IST)`,
    `Consultation Mode: ${values.consultationMode}`,
    ...(values.consultationMode === 'At My Location' ? [`Meeting Address: ${values.clientLocation}`] : []),
    ...(values.notes.trim() ? [`Notes: ${values.notes.trim()}`] : []),
    'Authorization: Customer consent provided',
    'Availability: Preferred time request only; appointment is not confirmed or reserved',
    '',
    'Please review and coordinate this appointment request.',
  ].join('\n');
}

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header scrolled appointment-site-header" id="header">
      <nav className="navbar container" aria-label="Main navigation">
        <Link aria-label="Fortune Loan Services home" className="brand brand-logo" to="/" onClick={closeMenu}>
          <img alt="Fortune Loan Services logo" src="/assets/fortune-logo.svg" />
        </Link>
        <button
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          className="menu-toggle"
          onClick={() => setMenuOpen((open) => !open)}
          type="button"
        >
          <span />
          <span />
          <span />
        </button>
        <div className={`nav-links${menuOpen ? ' open' : ''}`} id="navLinks">
          <Link to="/" onClick={closeMenu}>Home</Link>
          <Link to="/about-us" onClick={closeMenu}>About</Link>
          <Link to="/#loans" onClick={closeMenu}>Loan Solutions</Link>
          <Link to="/#partners" onClick={closeMenu}>Partners</Link>
          <Link to="/emi-calculator" onClick={closeMenu}>EMI Calculator</Link>
          <Link to="/join-us" onClick={closeMenu}>Join Us</Link>
          <Link to="/documents-upload" onClick={closeMenu}>Documents Upload</Link>
          <Link className="nav-cta refer-cta" to="/refer-and-earn" onClick={closeMenu}>Refer and Earn</Link>
          <Link className="nav-contact-cta" to="/contact" onClick={closeMenu}>Contact Us</Link>
        </div>
      </nav>
      <div aria-label="Fraud alert" className="fraud-alert-ticker" role="status">
        <div className="fraud-alert-track">
          <span>🚨 FRAUD ALERT: Never pay anyone in the name of Fortune Loan Services without admin confirmation. 📞 +91 90283 46900 | 📧 business@fortuneloan.services</span>
          <span aria-hidden="true">🚨 FRAUD ALERT: Never pay anyone in the name of Fortune Loan Services without admin confirmation. 📞 +91 90283 46900 | 📧 business@fortuneloan.services</span>
        </div>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="footer professional-footer" id="site-footer">
      <div className="container footer-main">
        <div className="footer-brand-column">
          <Link aria-label="Fortune Loan Services home" className="footer-logo-link" to="/">
            <img alt="Fortune Loan Services" src="/assets/fortune-logo.svg" />
          </Link>
          <p className="footer-tagline">Your Trusted Financial Partner</p>
          <p className="footer-intro">
            Guidance to help individuals, professionals and businesses explore suitable lending options through banks and NBFCs.
          </p>
          <div className="footer-cta-row">
            <Link className="footer-button footer-button-primary" to="/application">Apply Now</Link>
            <a className="footer-button footer-button-outline" href="tel:+919028346900">Call our team</a>
          </div>
        </div>
        <div className="footer-column">
          <h3>Explore</h3>
          <Link to="/about-us">About Fortune</Link>
          <Link to="/#loans">Loan Solutions</Link>
          <Link to="/#partners">Partner Network</Link>
          <Link to="/join-us">Join Our Network</Link>
        </div>
        <div className="footer-column">
          <h3>Quick Links</h3>
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/emi-calculator">EMI Calculator</Link>
          <Link to="/terms-of-services">Terms of Service</Link>
          <Link to="/documents-upload">Documents Upload</Link>
          <Link to="/refer-and-earn">Refer and Earn</Link>
        </div>
        <div className="footer-column footer-contact-column">
          <h3>Contact</h3>
          <a className="footer-contact-link" href="tel:+919028346900">
            <span aria-hidden="true" className="footer-contact-icon">☎</span>
            <span><small>Call us</small><strong>+91 90283 46900</strong></span>
          </a>
          <a className="footer-contact-link" href="mailto:business@fortuneloan.services">
            <span aria-hidden="true" className="footer-contact-icon">✉</span>
            <span><small>Email</small><strong>business@fortuneloan.services</strong></span>
          </a>
          <a className="footer-contact-link" href={`https://wa.me/${WHATSAPP_NUMBER}`} rel="noopener noreferrer" target="_blank">
            <span aria-hidden="true" className="footer-contact-icon">◉</span>
            <span><small>WhatsApp</small><strong>Message our team</strong></span>
          </a>
        </div>
      </div>
      <div className="container footer-addresses">
        <article className="footer-address-card">
          <div className="footer-address-heading">
            <span aria-hidden="true" className="footer-address-icon">⌖</span>
            <div><span className="footer-eyebrow">HEAD / CORPORATE ADDRESS</span><h3>Mumbai, Maharashtra</h3></div>
          </div>
          <p>27, Dalal St, Kala Ghoda, Fort, Mumbai, Maharashtra 400001</p>
          <a className="footer-map-link" href="https://www.google.com/maps/search/?api=1&query=27%2C%20Dalal%20St%2C%20Kala%20Ghoda%2C%20Fort%2C%20Mumbai%2C%20Maharashtra%20400001" rel="noopener noreferrer" target="_blank">Get directions ↗</a>
        </article>
        <article className="footer-address-card">
          <div className="footer-address-heading">
            <span aria-hidden="true" className="footer-address-icon">⌖</span>
            <div><span className="footer-eyebrow">REGISTERED OFFICE ADDRESS</span><h3>Baner, Pune, Maharashtra</h3></div>
          </div>
          <p>Baner, Pune, Maharashtra 411045</p>
          <a className="footer-map-link" href="https://www.google.com/maps/search/?api=1&query=Baner%2C%20Pune%2C%20Maharashtra%20411045" rel="noopener noreferrer" target="_blank">Get directions ↗</a>
        </article>
      </div>
      <div className="container footer-disclaimer">
        <strong>IMPORTANT INFORMATION</strong>
        <p>Fortune Loan Services facilitates loan assistance and connects applicants with potential lending options. Loan approval, interest rates, fees, eligibility and disbursement are determined by the respective lender and depend on its policies and the applicant’s profile.</p>
      </div>
      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <span>© 2026 Fortune Loan Services. All Rights Reserved.</span>
          <div className="footer-legal-links">
            <Link to="/terms-of-services">Terms of Service</Link>
            <Link to="/privacy-policy">Privacy Policy</Link>
            <Link to="/">Back to Home ↑</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function BookAppointmentPage() {
  useEffect(() => {
    document.title = 'Book an Appointment | Fortune Loan Services';
    let description = document.head.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!description) {
      description = document.createElement('meta');
      description.name = 'description';
      document.head.appendChild(description);
    }
    description.content = 'Request a loan consultation appointment with Fortune Loan Services. Your preferred time will be confirmed by our team.';

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = 'https://fortuneloan.services/book-appointment';
  }, []);

  const [prefill] = useState<AppointmentPrefill>(readAppointmentPrefill);
  const [values, setValues] = useState<AppointmentValues>(() => ({
    ...emptyValues,
    ...prefill,
    loanCategory: normalizeLoanCategory(prefill.loanCategory),
    loanType: normalizeLoanType(prefill.loanType),
    language: ['Hindi', 'English', 'Marathi'].includes(prefill.language || '') ? prefill.language || '' : '',
    appointmentDate: '',
    appointmentTime: '',
  }));
  const [errors, setErrors] = useState<AppointmentErrors>({});
  const [authorization, setAuthorization] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedValues, setSubmittedValues] = useState<AppointmentValues | null>(null);
  const [whatsappLaunchBlocked, setWhatsappLaunchBlocked] = useState(false);
  const [detailsVisible, setDetailsVisible] = useState(false);

  const today = getTodayInIndia();
  const slots = createTimeSlots(values.appointmentDate);
  const progress = [
    Boolean(values.consultationMode),
    Boolean(values.appointmentDate && values.appointmentTime && values.language),
    Boolean(values.fullName && values.mobile && values.email && values.state && values.city && values.pinCode
      && (values.consultationMode !== 'At My Location' || values.clientLocation.trim().length >= 8)),
    Boolean(values.loanCategory
      && (values.loanCategory === 'Salaried Person' ? values.companyName : values.businessFirmName).trim()
      && values.loanType
      && Number(values.loanAmount) >= MINIMUM_LOAN_AMOUNT && authorization),
  ];

  const setField = (field: keyof AppointmentValues, value: string) => {
    const sanitizedValue = field === 'mobile'
      ? value.replace(/\D/g, '').slice(0, 10)
      : field === 'pinCode'
        ? value.replace(/\D/g, '').slice(0, 6)
        : value;
    setValues((current) => ({
      ...current,
      [field]: sanitizedValue,
      ...(field === 'appointmentDate' ? { appointmentTime: '' } : {}),
      ...(field === 'loanCategory' ? { companyName: '', businessFirmName: '' } : {}),
    }));
    if (appointmentFields.includes(field as AppointmentField) || field === 'companyName' || field === 'businessFirmName' || field === 'clientLocation') {
      const nextError = getFieldError(field as AppointmentField, {
        ...values,
        [field]: sanitizedValue,
      }, createTimeSlots(field === 'appointmentDate' ? sanitizedValue : values.appointmentDate), getTodayInIndia());
      setErrors((current) => ({
        ...current,
        [field]: sanitizedValue ? nextError || undefined : undefined,
        ...(field === 'appointmentDate' ? { appointmentTime: undefined } : {}),
        ...(field === 'loanCategory' ? { companyName: undefined, businessFirmName: undefined } : {}),
      }));
      if (sanitizedValue && nextError) {
        const timerKey = `appointmentQuickAlert:${field}`;
        const existing = appointmentQuickAlertTimers.get(timerKey);
        if (typeof existing === 'number') window.clearTimeout(existing);
        const timer = window.setTimeout(() => {
        const fieldIds: Partial<Record<keyof AppointmentValues, string>> = {
          fullName: 'appointmentFullName',
          mobile: 'appointmentMobile',
          email: 'appointmentEmail',
          state: 'appointmentState',
          city: 'appointmentCity',
          pinCode: 'appointmentPinCode',
          loanAmount: 'appointmentLoanAmount',
          companyName: 'appointmentCompanyName',
          businessFirmName: 'appointmentBusinessName',
        };
        const control = document.getElementById(fieldIds[field] || '');
        if (control?.getAttribute('aria-invalid') === 'true') {
          control.classList.add('field-invalid');
        }
        }, 900);
        appointmentQuickAlertTimers.set(timerKey, timer);
      }
    } else {
      setErrors((current) => ({
        ...current,
        [field]: undefined,
      }));
    }
    setSubmitError('');
  };

  const validateOne = (field: AppointmentField) => {
    const message = getFieldError(field, values, createTimeSlots(values.appointmentDate), getTodayInIndia());
    setErrors((current) => ({ ...current, [field]: message || undefined }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: AppointmentErrors = {};
    const currentSlots = createTimeSlots(values.appointmentDate);
    const currentToday = getTodayInIndia();
    appointmentFields.forEach((field) => {
      const message = getFieldError(field, values, currentSlots, currentToday);
      if (message) nextErrors[field] = message;
    });
    if (values.loanCategory === 'Salaried Person') {
      const message = getFieldError('companyName', values, currentSlots, currentToday);
      if (message) nextErrors.companyName = message;
    } else if (values.loanCategory) {
      const message = getFieldError('businessFirmName', values, currentSlots, currentToday);
      if (message) nextErrors.businessFirmName = message;
    }
    if (values.consultationMode === 'At My Location' && values.clientLocation.trim().length < 8) {
      nextErrors.clientLocation = 'Enter the complete address where you would like to meet.';
    }
    if (!authorization) {
      nextErrors.authorization = 'Please agree to the authorization before submitting your request.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const fieldIdMap: Partial<Record<keyof AppointmentErrors, string>> = {
        clientLocation: 'appointmentClientLocation',
        appointmentDate: 'appointmentDate',
        appointmentTime: 'appointmentTime',
        language: 'appointmentLanguage',
        fullName: 'appointmentFullName',
        mobile: 'appointmentMobile',
        email: 'appointmentEmail',
        state: 'appointmentState',
        city: 'appointmentCity',
        pinCode: 'appointmentPinCode',
        loanCategory: 'appointmentLoanCategory',
        companyName: 'appointmentCompanyName',
        businessFirmName: 'appointmentBusinessName',
        loanType: 'appointmentLoanType',
        loanAmount: 'appointmentLoanAmount',
        authorization: 'appointmentAuthorization',
      };
      const firstField = Object.keys(nextErrors)[0] as keyof AppointmentErrors;
      const firstError = nextErrors[firstField];
      const firstControl = document.getElementById(fieldIdMap[firstField] || '');
      window.alert(`Please correct the form before submitting.\n\n${firstError || 'Check the highlighted field.'}`);
      if (firstControl) {
        firstControl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        window.setTimeout(() => firstControl.focus(), 250);
      }
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');
    setWhatsappLaunchBlocked(false);

    const appointmentDate = formatAppointmentDate(values.appointmentDate);
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildWhatsAppMessage(values))}`;
    let whatsappOpened = false;
    try {
      const whatsappWindow = window.open(whatsappUrl, '_blank');
      if (whatsappWindow) {
        whatsappWindow.opener = null;
        whatsappOpened = true;
      }
    } catch (error) {
      console.error('Could not open the WhatsApp appointment message:', error);
    }
    setWhatsappLaunchBlocked(!whatsappOpened);

    const payload = {
      _subject: `Fortune Loan Services | Appointment Request${values.applicationId ? ` | ${values.applicationId}` : ''}`,
      'Form Type': 'Appointment Booking',
      'Customer Name': values.fullName.trim(),
      'Mobile Number': values.mobile,
      'Email Address': values.email.trim(),
      'Application ID': values.applicationId.trim() || 'Not provided',
      'Loan Category': values.loanCategory,
      ...(values.loanCategory === 'Salaried Person'
        ? { 'Company Name': values.companyName.trim() }
        : { 'Business / Firm Name': values.businessFirmName.trim() }),
      'Loan Type': values.loanType.trim(),
      'Required Loan Amount': `₹${Number(values.loanAmount).toLocaleString('en-IN')}`,
      State: values.state.trim(),
      'City / District': values.city.trim(),
      'PIN Code': values.pinCode,
      'Preferred Language': values.language,
      'Preferred Appointment Date': appointmentDate,
      'Preferred Appointment Time (IST)': values.appointmentTime,
      'Consultation Mode': values.consultationMode,
      ...(values.consultationMode === 'At My Location' ? { 'Meeting Address': values.clientLocation.trim() } : {}),
      ...(values.notes.trim() ? { 'Notes for the Advisor': values.notes.trim() } : {}),
      Authorization: 'Agreed',
      'Availability Notice': 'Requested date and time are preferences only and are not confirmed or reserved.',
    };

    try {
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const result: { success?: boolean; message?: string } | null = await response.json().catch(() => null);
      if (!response.ok || result?.success !== true) {
        throw new Error(result?.message || 'We could not submit your appointment request. Please try again.');
      }

      setSubmittedValues({ ...values });
      setDetailsVisible(false);
      setSubmitError('');
      setErrors({});
      try {
        window.sessionStorage.removeItem(APPOINTMENT_PREFILL_KEY);
      } catch (error) {
        console.error('Unable to clear saved appointment details:', error);
      }
    } catch (error) {
      console.error('Appointment request email failed:', error);
      setSubmitError(error instanceof Error ? error.message : 'We could not submit your appointment request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappUrl = submittedValues
    ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildWhatsAppMessage(submittedValues))}`
    : '';

  return (
    <div className="appointment-page">
      <SiteHeader />
      <motion.main
        className="appointment-main"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
      >
        <section className="appointment-hero">
          <div aria-hidden="true" className="appointment-hero-grid" />
          <div className="container appointment-hero-content">
            <span className="appointment-eyebrow"><i /> FINANCIAL SERVICE APPOINTMENT</span>
            <h1>Let’s plan your next <span>financial step.</span></h1>
            <p>Request a personal consultation with our loan assistance team. Your preferred time is sent as a request for confirmation.</p>
          </div>
        </section>

        <section className="container appointment-content" aria-labelledby="appointmentFormTitle">
          <div className="appointment-layout">
            <div className="appointment-card">
              <div className="appointment-card-heading">
                <span className="appointment-kicker">BOOK AN APPOINTMENT</span>
                <h2 id="appointmentFormTitle">Share your appointment preferences</h2>
                <p>Fields marked <strong>*</strong> are required. We’ll use your application details to help the team prepare for your consultation.</p>
                {prefill.applicationId && (
                  <div className="appointment-prefill-note" role="status">
                    <span aria-hidden="true">✓</span> Application details were filled from your submitted application.
                  </div>
                )}
                <ol className="appointment-progress" aria-label="Appointment request progress">
                  {['Mode', 'Date & Time', 'Contact', 'Loan Info'].map((label, index) => (
                    <li className={progress[index] ? 'is-done' : ''} data-progress-step={index + 1} key={label}>
                      <span>{progress[index] ? '✓' : index + 1}</span>
                      <strong>{label}</strong>
                    </li>
                  ))}
                </ol>
              </div>

              <form className="appointment-form" noValidate onSubmit={handleSubmit}>
                <div className="appointment-section-heading">
                  <span>01</span>
                  <div><h3>How would you like to meet?</h3><p>Choose your preferred consultation mode.</p></div>
                </div>
                <div aria-label="Consultation mode" className="appointment-mode-grid" role="radiogroup">
                  {[
                    ['Phone Call', '☎', 'Our advisor calls your mobile'],
                    ['Video Call', '▣', 'WhatsApp or Google Meet'],
                    ['Office Visit', '⌂', 'Meet us in Mumbai or Pune'],
                    ['At My Location', '⌖', 'Request a meeting at your location'],
                  ].map(([mode, icon, description]) => (
                    <label className={`appointment-mode-option${values.consultationMode === mode ? ' is-selected' : ''}`} key={mode}>
                      <input id={mode === 'Phone Call' ? 'appointmentConsultationMode' : undefined} checked={values.consultationMode === mode} name="consultationMode" type="radio" value={mode} onChange={() => setField('consultationMode', mode)} />
                      <span aria-hidden="true" className="appointment-mode-icon">{icon}</span>
                      <span><strong>{mode}</strong><small>{description}</small></span>
                      <span aria-hidden="true" className="appointment-mode-check">{values.consultationMode === mode ? '✓' : ''}</span>
                    </label>
                  ))}
                </div>
                {values.consultationMode === 'At My Location' && (
                  <div className="appointment-field appointment-location-field">
                    <label htmlFor="appointmentClientLocation">Preferred Meeting Address <b>*</b></label>
                    <textarea
                      id="appointmentClientLocation"
                      aria-invalid={!!errors.clientLocation}
                      aria-describedby={errors.clientLocation ? 'appointmentClientLocationError' : undefined}
                      maxLength={300}
                      placeholder="Enter the address where you would like to meet"
                      rows={2}
                      value={values.clientLocation}
                      onChange={(event) => {
                        setField('clientLocation', event.target.value);
                        setErrors((current) => ({ ...current, clientLocation: undefined }));
                      }}
                    />
                    {errors.clientLocation && <small className="appointment-field-error" id="appointmentClientLocationError">{errors.clientLocation}</small>}
                  </div>
                )}

                <div className="appointment-section-heading">
                  <span>02</span>
                  <div><h3>Choose a preferred date and time</h3><p>All times are shown in Indian Standard Time (IST).</p></div>
                </div>
                <div className="appointment-fields appointment-schedule-fields">
                  <div className="appointment-field">
                    <label htmlFor="appointmentDate">Preferred Appointment Date <b>*</b></label>
                    <input id="appointmentDate" min={today} aria-invalid={!!errors.appointmentDate} aria-describedby={errors.appointmentDate ? 'appointmentDateError' : undefined} type="date" value={values.appointmentDate} onBlur={() => validateOne('appointmentDate')} onChange={(event) => setField('appointmentDate', event.target.value)} />
                    {errors.appointmentDate && <small className="appointment-field-error" id="appointmentDateError">{errors.appointmentDate}</small>}
                  </div>
                  <div className="appointment-field">
                    <label htmlFor="appointmentLanguage">Preferred Language <b>*</b></label>
                    <select id="appointmentLanguage" aria-invalid={!!errors.language} aria-describedby={errors.language ? 'appointmentLanguageError' : undefined} value={values.language} onBlur={() => validateOne('language')} onChange={(event) => setField('language', event.target.value)}>
                      <option value="">Select language</option>
                      <option value="English">English</option>
                      <option value="Hindi">Hindi (हिंदी)</option>
                      <option value="Marathi">Marathi (मराठी)</option>
                    </select>
                    {errors.language && <small className="appointment-field-error" id="appointmentLanguageError">{errors.language}</small>}
                  </div>
                  <div className="appointment-field appointment-time-field">
                    <label htmlFor="appointmentTime">Preferred 30-Minute Time Slot (IST) <b>*</b></label>
                    <select id="appointmentTime" disabled={!values.appointmentDate || slots.length === 0} aria-invalid={!!errors.appointmentTime} aria-describedby={errors.appointmentTime ? 'appointmentTimeError' : undefined} value={values.appointmentTime} onBlur={() => validateOne('appointmentTime')} onChange={(event) => setField('appointmentTime', event.target.value)}>
                      <option value="">{values.appointmentDate ? 'Select a preferred time' : 'Select a date first'}</option>
                      {slots.map((slot) => <option key={slot.value} value={slot.value}>{slot.label}</option>)}
                    </select>
                    {errors.appointmentTime && <small className="appointment-field-error" id="appointmentTimeError">{errors.appointmentTime}</small>}
                    {values.appointmentDate && slots.length === 0 && <small className="appointment-field-hint">No future time preferences remain today. Please choose another date.</small>}
                  </div>
                </div>

                <div className="appointment-availability-note">
                  <span aria-hidden="true">i</span>
                  <p>These are preferred time requests, not live availability or reservations. Our team will contact you to confirm the appointment.</p>
                </div>

                <div className="appointment-section-heading">
                  <span>03</span>
                  <div><h3>Your contact details</h3><p>Share your contact details so our team can coordinate your appointment.</p></div>
                </div>
                <div className="appointment-fields">
                  <div className="appointment-field">
                    <label htmlFor="appointmentFullName">Full Name <b>*</b></label>
                    <input id="appointmentFullName" autoComplete="name" aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? 'appointmentFullNameError' : undefined} placeholder="Enter your full name" value={values.fullName} onBlur={() => validateOne('fullName')} onChange={(event) => setField('fullName', event.target.value)} />
                    {errors.fullName && <small className="appointment-field-error" id="appointmentFullNameError">{errors.fullName}</small>}
                  </div>
                  <div className="appointment-field">
                    <label htmlFor="appointmentMobile">Mobile Number <b>*</b></label>
                    <input id="appointmentMobile" autoComplete="tel-national" inputMode="numeric" maxLength={10} aria-invalid={!!errors.mobile} aria-describedby={errors.mobile ? 'appointmentMobileError' : undefined} placeholder="10-digit Indian mobile number" value={values.mobile} onBlur={() => validateOne('mobile')} onChange={(event) => setField('mobile', event.target.value.replace(/\D/g, '').slice(0, 10))} />
                    {errors.mobile && <small className="appointment-field-error" id="appointmentMobileError">{errors.mobile}</small>}
                  </div>
                  <div className="appointment-field">
                    <label htmlFor="appointmentEmail">Email Address <b>*</b></label>
                    <input id="appointmentEmail" autoComplete="email" aria-invalid={!!errors.email} aria-describedby={errors.email ? 'appointmentEmailError' : undefined} placeholder="name@example.com" type="email" value={values.email} onBlur={() => validateOne('email')} onChange={(event) => setField('email', event.target.value)} />
                    {errors.email && <small className="appointment-field-error" id="appointmentEmailError">{errors.email}</small>}
                  </div>
                  <div className="appointment-field">
                    <label htmlFor="appointmentState">State <b>*</b></label>
                    <input id="appointmentState" autoComplete="address-level1" aria-invalid={!!errors.state} aria-describedby={errors.state ? 'appointmentStateError' : undefined} placeholder="Enter your state" value={values.state} onBlur={() => validateOne('state')} onChange={(event) => setField('state', event.target.value)} />
                    {errors.state && <small className="appointment-field-error" id="appointmentStateError">{errors.state}</small>}
                  </div>
                  <div className="appointment-field">
                    <label htmlFor="appointmentCity">City / District <b>*</b></label>
                    <input id="appointmentCity" autoComplete="address-level2" aria-invalid={!!errors.city} aria-describedby={errors.city ? 'appointmentCityError' : undefined} placeholder="Enter your city or district" value={values.city} onBlur={() => validateOne('city')} onChange={(event) => setField('city', event.target.value)} />
                    {errors.city && <small className="appointment-field-error" id="appointmentCityError">{errors.city}</small>}
                  </div>
                  <div className="appointment-field">
                    <label htmlFor="appointmentPinCode">PIN Code <b>*</b></label>
                    <input id="appointmentPinCode" autoComplete="postal-code" inputMode="numeric" maxLength={6} aria-invalid={!!errors.pinCode} aria-describedby={errors.pinCode ? 'appointmentPinCodeError' : undefined} placeholder="6-digit PIN code" value={values.pinCode} onBlur={() => validateOne('pinCode')} onChange={(event) => setField('pinCode', event.target.value.replace(/\D/g, '').slice(0, 6))} />
                    {errors.pinCode && <small className="appointment-field-error" id="appointmentPinCodeError">{errors.pinCode}</small>}
                  </div>
                </div>

                <div className="appointment-section-heading">
                  <span>04</span>
                  <div><h3>Tell us about your loan</h3><p>Confirm the details from your application.</p></div>
                </div>
                <div className="appointment-fields">
                  <div className="appointment-field">
                    <label htmlFor="appointmentLoanCategory">Loan Category <b>*</b></label>
                    <select id="appointmentLoanCategory" aria-invalid={!!errors.loanCategory} aria-describedby={errors.loanCategory ? 'appointmentLoanCategoryError' : undefined} value={values.loanCategory} onBlur={() => validateOne('loanCategory')} onChange={(event) => setField('loanCategory', event.target.value)}>
                      <option value="">Select loan category</option>
                      {loanCategories.map((category) => <option key={category} value={category}>{category}</option>)}
                    </select>
                    {errors.loanCategory && <small className="appointment-field-error" id="appointmentLoanCategoryError">{errors.loanCategory}</small>}
                  </div>
                  {values.loanCategory && (
                    <div className="appointment-field">
                      <label htmlFor={values.loanCategory === 'Salaried Person' ? 'appointmentCompanyName' : 'appointmentBusinessName'}>
                        {values.loanCategory === 'Salaried Person' ? 'Company Name' : 'Business / Firm Name'} <b>*</b>
                      </label>
                      <input
                        id={values.loanCategory === 'Salaried Person' ? 'appointmentCompanyName' : 'appointmentBusinessName'}
                        autoComplete="organization"
                        aria-invalid={!!(values.loanCategory === 'Salaried Person' ? errors.companyName : errors.businessFirmName)}
                        aria-describedby={values.loanCategory === 'Salaried Person'
                          ? (errors.companyName ? 'appointmentCompanyNameError' : undefined)
                          : (errors.businessFirmName ? 'appointmentBusinessNameError' : undefined)}
                        placeholder={values.loanCategory === 'Salaried Person' ? 'Enter your employer or company name' : 'Enter your business or firm name'}
                        value={values.loanCategory === 'Salaried Person' ? values.companyName : values.businessFirmName}
                        onBlur={() => validateOne(values.loanCategory === 'Salaried Person' ? 'companyName' : 'businessFirmName')}
                        onChange={(event) => setField(values.loanCategory === 'Salaried Person' ? 'companyName' : 'businessFirmName', event.target.value)}
                      />
                      {values.loanCategory === 'Salaried Person' && errors.companyName && (
                        <small className="appointment-field-error" id="appointmentCompanyNameError">{errors.companyName}</small>
                      )}
                      {values.loanCategory !== 'Salaried Person' && errors.businessFirmName && (
                        <small className="appointment-field-error" id="appointmentBusinessNameError">{errors.businessFirmName}</small>
                      )}
                    </div>
                  )}
                  <div className="appointment-field">
                    <label htmlFor="appointmentLoanType">Loan Type <b>*</b></label>
                    <select id="appointmentLoanType" aria-invalid={!!errors.loanType} aria-describedby={errors.loanType ? 'appointmentLoanTypeError' : undefined} value={values.loanType} onBlur={() => validateOne('loanType')} onChange={(event) => setField('loanType', event.target.value)}>
                      <option value="">Select loan type</option>
                      {loanTypes.map((loanType) => <option key={loanType.value} value={loanType.value}>{loanType.label}</option>)}
                    </select>
                    {errors.loanType && <small className="appointment-field-error" id="appointmentLoanTypeError">{errors.loanType}</small>}
                  </div>
                  <div className="appointment-field">
                    <label htmlFor="appointmentLoanAmount">Required Loan Amount <b>*</b></label>
                    <div className="appointment-amount-input">
                      <span aria-hidden="true">₹</span>
                        <input id="appointmentLoanAmount" inputMode="numeric" min={MINIMUM_LOAN_AMOUNT} aria-invalid={!!errors.loanAmount} aria-describedby={errors.loanAmount ? 'appointmentLoanAmountError appointmentLoanAmountWords' : 'appointmentLoanAmountHint appointmentLoanAmountWords'} placeholder="1,00,000 or more" type="number" value={values.loanAmount} onBlur={() => validateOne('loanAmount')} onChange={(event) => setField('loanAmount', event.target.value)} />
                    </div>
                      {amountToWords(values.loanAmount) && (
                        <small className="appointment-field-hint appointment-amount-words" id="appointmentLoanAmountWords" aria-live="polite">
                          {amountToWords(values.loanAmount)}
                        </small>
                      )}
                    <small className="appointment-field-hint" id="appointmentLoanAmountHint">Minimum loan amount: ₹1,00,000</small>
                    {errors.loanAmount && <small className="appointment-field-error" id="appointmentLoanAmountError">{errors.loanAmount}</small>}
                  </div>
                </div>

                <div className="appointment-amount-presets" aria-label="Quick loan amount selection">
                  <span>Quick amount selection</span>
                  {[['1 Lakh', '100000'], ['5 Lakh', '500000'], ['10 Lakh', '1000000'], ['50 Lakh', '5000000'], ['75 Lakh', '7500000'], ['1 Crore', '10000000'], ['2 Crore', '20000000'], ['5 Crore Plus', '50000000'], ['15 Crore Plus', '150000000']].map(([label, amount]) => (
                    <button aria-pressed={values.loanAmount === amount} className={values.loanAmount === amount ? 'is-selected' : ''} key={amount} type="button" onClick={() => setField('loanAmount', amount)}>₹{label}</button>
                  ))}
                </div>

                <div className="appointment-field appointment-notes-field">
                  <label htmlFor="appointmentNotes">Notes or Questions for Our Advisor <span>(Optional)</span></label>
                  <textarea id="appointmentNotes" maxLength={400} placeholder="Share any details that may help us prepare for your consultation" rows={3} value={values.notes} onChange={(event) => setField('notes', event.target.value)} />
                  <small className="appointment-field-hint">{values.notes.length} / 400</small>
                </div>

                <label className="appointment-consent">
                  <input id="appointmentAuthorization" checked={authorization} type="checkbox" onChange={(event) => {
                    setAuthorization(event.target.checked);
                    setErrors((current) => ({ ...current, authorization: undefined }));
                  }} />
                  <span>
                    <strong>Authorization <b>*</b></strong>
                    I confirm that the information provided is accurate and authorize Fortune Loan Services to use it to process this request. I agree to the applicable <Link to="/terms-of-services">Terms and Conditions</Link> and <Link to="/privacy-policy">Privacy Policy</Link>. Service-related communications may be sent by SMS, email, WhatsApp or RCS. Promotional communications are optional and are not a condition for submitting this request.
                  </span>
                </label>
                {errors.authorization && <small className="appointment-field-error appointment-consent-error">{errors.authorization}</small>}

                {submitError && <div className="appointment-submit-error" role="alert">{submitError}</div>}
                <button className="appointment-submit" disabled={isSubmitting} type="submit">
                  {isSubmitting ? <><span aria-hidden="true" className="appointment-spinner" /> Submitting request…</> : <>Submit Appointment Request <span aria-hidden="true">↗</span></>}
                </button>
                <p className="appointment-submit-note">Your details will be emailed to our team, and WhatsApp will open with the complete request ready to send. Tap Send in WhatsApp to share it.</p>
              </form>
            </div>

            <aside className="appointment-side-card" aria-label="Appointment information">
              <div className="appointment-side-icon" aria-hidden="true">✦</div>
              <span className="appointment-kicker">WHAT HAPPENS NEXT</span>
              <h2>A clear next step, with no false promises.</h2>
              <ol>
                <li><span>01</span><div><strong>Send your request</strong><p>We’ll receive the details connected to your application.</p></div></li>
                <li><span>02</span><div><strong>Our team reviews it</strong><p>We’ll check your preferred time and contact you directly.</p></div></li>
                <li><span>03</span><div><strong>We confirm together</strong><p>Your appointment is confirmed only after our team contacts you.</p></div></li>
              </ol>
              <div className="appointment-side-contact">
                <small>Need help?</small>
                <a href="tel:+919028346900">+91 90283 46900</a>
                <a href="mailto:business@fortuneloan.services">business@fortuneloan.services</a>
              </div>
            </aside>
          </div>
        </section>
      </motion.main>
      <SiteFooter />

      {submittedValues && (
        <motion.div
          className="appointment-success-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          role="presentation"
        >
          <motion.section
            aria-labelledby="appointmentSuccessTitle"
            aria-modal="true"
            className="appointment-success-card"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            role="dialog"
            transition={{ duration: 0.25 }}
          >
            <button
              aria-label="Close appointment confirmation"
              className="appointment-success-close"
              onClick={() => setSubmittedValues(null)}
              type="button"
            >
              ×
            </button>
            <span aria-hidden="true" className="appointment-success-icon">✓</span>
            <span className="appointment-kicker">REQUEST SUBMITTED</span>
            <h2 id="appointmentSuccessTitle">Thank you, {submittedValues.fullName}!</h2>
            <p className="appointment-success-message">
              {whatsappLaunchBlocked
                ? 'Your appointment request has been submitted to our team. WhatsApp did not open automatically; use the link below to send the complete request.'
                : 'Your appointment request has been submitted to our team. WhatsApp opened with your complete request—tap Send there to share it with us.'}
            </p>
            <div className="appointment-success-actions">
              <Link className="appointment-home-button" to="/">GO TO HOME PAGE</Link>
              <button className="appointment-details-button" type="button" aria-expanded={detailsVisible} onClick={() => setDetailsVisible((visible) => !visible)}>VIEW APPOINTMENT DETAILS</button>
            </div>
            {detailsVisible && (
              <dl className="appointment-confirmation-details">
                <div><dt>Customer Name</dt><dd>{submittedValues.fullName}</dd></div>
                {submittedValues.applicationId && <div><dt>Application ID</dt><dd>{submittedValues.applicationId}</dd></div>}
                <div><dt>Loan Category</dt><dd>{submittedValues.loanCategory}</dd></div>
                <div>
                  <dt>{submittedValues.loanCategory === 'Salaried Person' ? 'Company Name' : 'Business / Firm Name'}</dt>
                  <dd>{submittedValues.loanCategory === 'Salaried Person' ? submittedValues.companyName : submittedValues.businessFirmName}</dd>
                </div>
                <div><dt>Appointment Date</dt><dd>{formatAppointmentDate(submittedValues.appointmentDate)}</dd></div>
                <div><dt>Appointment Time</dt><dd>{submittedValues.appointmentTime} (IST)</dd></div>
                <div><dt>Preferred Language</dt><dd>{submittedValues.language}</dd></div>
              </dl>
            )}
            {whatsappLaunchBlocked && (
              <a className="appointment-whatsapp-link" href={whatsappUrl} rel="noopener noreferrer" target="_blank">
                Open WhatsApp to send your request ↗
              </a>
            )}
            <small className="appointment-confirmation-note">Please tap Send in WhatsApp to share the message. Your requested time is not confirmed or reserved; our team will contact you to confirm.</small>
          </motion.section>
        </motion.div>
      )}
    </div>
  );
}
