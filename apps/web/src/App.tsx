import React, { useEffect } from 'react';
import { useAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import { userAtom, themeAtom } from './store';
import { loadTokenFromStorage, api, setAuthToken, type Project } from './lib/api';

function useTheme() {
  const [theme, setTheme] = useAtom(themeAtom);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('theme', theme);
  }, [theme]);
  return { theme, setTheme } as const;
}

function Landing({ onRegistered }: { onRegistered: () => void }) {
  const { t, i18n } = useTranslation();
  const [, setUser] = useAtom(userAtom);
  useEffect(() => {
    loadTokenFromStorage();
  }, []);

  async function register(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get('name'));
    const email = String(form.get('email'));
    const res = await api.post('/api/auth/register', { name, email });
    const { token, user } = res.data;
    setAuthToken(token);
    setUser(user);
    onRegistered();
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full space-y-4">
        <h1 className="text-3xl font-bold text-center">{t('welcome')}</h1>
        <p className="text-center text-gray-500">{t('getStarted')}</p>
        <form onSubmit={register} className="space-y-3">
          <div>
            <label className="block text-sm mb-1">{t('name')}</label>
            <input name="name" className="w-full border rounded px-3 py-2" required />
          </div>
          <div>
            <label className="block text-sm mb-1">{t('email')}</label>
            <input name="email" type="email" className="w-full border rounded px-3 py-2" required />
          </div>
          <button className="w-full bg-black text-white rounded py-2">{t('register')}</button>
        </form>
        <div className="flex justify-between items-center text-sm">
          <button onClick={() => i18n.changeLanguage(i18n.language === 'ar' ? 'en' : 'ar')} className="underline">{t('language')}</button>
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}

function ThemeToggle() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  return (
    <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="underline">
      {t('darkMode')}
    </button>
  );
}

function Header({ onLogout }: { onLogout: () => void }) {
  const { t, i18n } = useTranslation();
  const [user] = useAtom(userAtom);
  const { theme, setTheme } = useTheme();
  return (
    <div className="flex justify-between items-center p-4 border-b">
      <div className="flex items-center gap-2">
        <span>{t('hi')}</span>
        <strong>{user?.name}</strong>
      </div>
      <div className="flex items-center gap-3">
        <button onClick={() => i18n.changeLanguage(i18n.language === 'ar' ? 'en' : 'ar')} className="underline">{t('language')}</button>
        <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="underline">{t('darkMode')}</button>
        <button onClick={onLogout} className="underline text-red-600">{t('logout')}</button>
      </div>
    </div>
  );
}

function Dashboard({ onCreateProject, onOpenProject }: { onCreateProject: () => void; onOpenProject: (id: string) => void }) {
  const { t } = useTranslation();
  const [projects, setProjects] = React.useState<Project[]>([]);
  useEffect(() => {
    api.get('/api/projects').then(r => setProjects(r.data.projects));
  }, []);
  return (
    <div>
      <div className="p-4 flex justify-between items-center">
        <h2 className="text-xl font-semibold">{t('projects')}</h2>
        <button onClick={onCreateProject} className="bg-black text-white rounded px-3 py-1">{t('newProject')}</button>
      </div>
      <div className="p-4 grid gap-3">
        {projects.length === 0 ? (
          <div className="text-gray-500">{t('newProject')}</div>
        ) : (
          projects.map(p => (
            <div key={p.id} className="border rounded p-3 flex justify-between items-center">
              <div>
                <div className="font-medium">{p.name}</div>
                <div className="text-sm text-gray-500">{p.companyType}</div>
              </div>
              <button onClick={() => onOpenProject(p.id)} className="underline">Open</button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Wizard({ onDone }: { onDone: (projectId: string) => void }) {
  const { t } = useTranslation();
  const [name, setName] = React.useState('My Company');
  const [companyType, setCompanyType] = React.useState<'REAL_ESTATE'|'SOFTWARE'|'RETAIL'>('REAL_ESTATE');
  const [departments, setDepartments] = React.useState<{ name: string; employees: string[] }[]>([]);
  const [deptInput, setDeptInput] = React.useState('');
  const [employeeInput, setEmployeeInput] = React.useState('');
  const [selectedDeptIndex, setSelectedDeptIndex] = React.useState<number | null>(null);

  function addDepartment() {
    if (!deptInput.trim()) return;
    setDepartments(prev => [...prev, { name: deptInput.trim(), employees: [] }]);
    setDeptInput('');
  }
  function addEmployee() {
    if (selectedDeptIndex === null || !employeeInput.trim()) return;
    setDepartments(prev => prev.map((d, i) => i === selectedDeptIndex ? { ...d, employees: [...d.employees, employeeInput.trim()] } : d));
    setEmployeeInput('');
  }
  async function submit() {
    const projectRes = await api.post('/api/projects', { name, companyType });
    const projectId = projectRes.data.project.id as string;
    for (const d of departments) {
      const deptRes = await api.post(`/api/projects/${projectId}/departments`, { name: d.name });
      const deptId = deptRes.data.department.id as string;
      for (const emp of d.employees) {
        await api.post(`/api/departments/${deptId}/employees`, { fullName: emp });
      }
    }
    await api.post(`/api/projects/${projectId}/finalize`);
    onDone(projectId);
  }

  return (
    <div className="p-4 max-w-3xl mx-auto space-y-4">
      <h2 className="text-xl font-semibold">{t('newProject')}</h2>
      <div className="grid gap-3">
        <div>
          <label className="block text-sm mb-1">Project Name</label>
          <input value={name} onChange={e => setName(e.target.value)} className="w-full border rounded px-3 py-2" />
        </div>
        <div>
          <label className="block text-sm mb-1">{t('companyType')}</label>
          <select value={companyType} onChange={e => setCompanyType(e.target.value as any)} className="w-full border rounded px-3 py-2">
            <option value="REAL_ESTATE">Real Estate</option>
            <option value="SOFTWARE">Software</option>
            <option value="RETAIL">Retail</option>
          </select>
        </div>
        <div>
          <label className="block text-sm mb-1">{t('departments')}</label>
          <div className="flex gap-2">
            <input value={deptInput} onChange={e => setDeptInput(e.target.value)} className="flex-1 border rounded px-3 py-2" />
            <button onClick={addDepartment} className="bg-black text-white rounded px-3">+</button>
          </div>
          <div className="mt-2 grid gap-2">
            {departments.map((d, i) => (
              <div key={i} className="border rounded p-2">
                <div className="flex justify-between items-center">
                  <div className="font-medium">{d.name}</div>
                  <button className={"underline " + (selectedDeptIndex === i ? 'font-bold' : '')} onClick={() => setSelectedDeptIndex(i)}>Select</button>
                </div>
                <div className="mt-2 flex gap-2">
                  <input value={selectedDeptIndex === i ? employeeInput : ''} onChange={e => setEmployeeInput(e.target.value)} placeholder="Add employee" className="flex-1 border rounded px-3 py-2" />
                  <button onClick={addEmployee} className="bg-black text-white rounded px-3">Add</button>
                </div>
                <ul className="text-sm text-gray-600 mt-2 list-disc list-inside">
                  {d.employees.map((e, idx) => <li key={idx}>{e}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
      <button onClick={submit} className="bg-black text-white rounded px-4 py-2">{t('submit')}</button>
    </div>
  );
}

function SiteView({ projectId }: { projectId: string }) {
  const [project, setProject] = React.useState<any>(null);
  useEffect(() => {
    api.get(`/api/projects/${projectId}`).then(r => setProject(r.data.project));
  }, [projectId]);
  if (!project) return <div className="p-4">Loading...</div>;
  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold">{project.name}</h2>
      <div className="mt-4 grid gap-4">
        {project.departments.map((d: any) => (
          <div key={d.id} className="border rounded p-3">
            <div className="font-semibold">{d.name}</div>
            <ul className="mt-2 list-disc list-inside">
              {d.employees.map((e: any) => <li key={e.id}>{e.fullName}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [, setUser] = useAtom(userAtom);
  const [route, setRoute] = React.useState<'landing'|'dashboard'|'wizard'|'site'>('landing');
  const [currentProjectId, setCurrentProjectId] = React.useState<string | null>(null);

  useEffect(() => {
    loadTokenFromStorage();
    if (localStorage.getItem('token')) setRoute('dashboard');
  }, []);

  function onRegistered() { setRoute('dashboard'); }
  function onLogout() { setAuthToken(undefined); setUser(null); setRoute('landing'); }
  function onCreateProject() { setRoute('wizard'); }
  function onOpenProject(id: string) { setCurrentProjectId(id); setRoute('site'); }
  function onDone(projectId: string) { setCurrentProjectId(projectId); setRoute('site'); }

  return (
    <div className="min-h-screen bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100">
      {route !== 'landing' && <Header onLogout={onLogout} />}
      {route === 'landing' && <Landing onRegistered={onRegistered} />}
      {route === 'dashboard' && <Dashboard onCreateProject={onCreateProject} onOpenProject={onOpenProject} />}
      {route === 'wizard' && <Wizard onDone={onDone} />}
      {route === 'site' && currentProjectId && <SiteView projectId={currentProjectId} />}
    </div>
  );
}
