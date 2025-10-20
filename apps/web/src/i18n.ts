import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

const resources = {
  en: {
    translation: {
      welcome: 'Welcome',
      getStarted: 'Get started',
      name: 'Name',
      email: 'Email',
      register: 'Register',
      hi: 'Hi',
      logout: 'Logout',
      language: 'Language',
      darkMode: 'Dark mode',
      projects: 'Projects',
      newProject: 'Create new project',
      companyType: 'Company type',
      departments: 'Departments',
      employees: 'Employees',
      submit: 'Submit',
    }
  },
  ar: {
    translation: {
      welcome: 'اهلا بيك',
      getStarted: 'ابدأ',
      name: 'الاسم',
      email: 'البريد الالكتروني',
      register: 'تسجيل',
      hi: 'اهلا',
      logout: 'تسجيل الخروج',
      language: 'اللغة',
      darkMode: 'الوضع الليلي',
      projects: 'المشاريع',
      newProject: 'انشاء مشروع جديد',
      companyType: 'نوع الشركة',
      departments: 'الاقسام',
      employees: 'الموظفون',
      submit: 'تأكيد',
    }
  }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'ar',
    interpolation: { escapeValue: false },
    detection: { order: ['querystring', 'localStorage', 'navigator'], caches: ['localStorage'] }
  });

export default i18n;
