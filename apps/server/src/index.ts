import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { Request, Response, NextFunction } from 'express';
import nodemailer from 'nodemailer';

const app = express();
const prisma = new PrismaClient();

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const WEB_BASE_URL = CLIENT_ORIGIN;
const SMTP_URL = process.env.SMTP_URL;

function getMailer() {
  if (SMTP_URL && SMTP_URL.length > 0) {
    return nodemailer.createTransport(SMTP_URL);
  }
  // Fallback for development: logs emails to console as JSON
  return nodemailer.createTransport({ jsonTransport: true });
}

app.use(helmet());
app.use(cors({ origin: [CLIENT_ORIGIN, 'http://localhost:5173', 'http://localhost:5174'], credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use(rateLimit({ windowMs: 60_000, max: 120 }));

function createToken(userId: string) {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: '7d' });
}

function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ')
    ? header.slice('Bearer '.length)
    : undefined;
  if (!token) return res.status(401).json({ error: 'unauthorized' });
  try {
    const payload = jwt.verify(token, JWT_SECRET) as any;
    (req as any).userId = payload.sub as string;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'invalid_token' });
  }
}

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// Signup/login (simple: create user by email+name, return JWT)
const authSchema = z.object({ name: z.string().min(1), email: z.string().email() });
app.post('/api/auth/register', async (req: Request, res: Response) => {
  const parse = authSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: 'invalid_input' });
  const { name, email } = parse.data;
  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    user = await prisma.user.create({ data: { name, email } });
  } else if (user.name !== name) {
    user = await prisma.user.update({ where: { id: user.id }, data: { name } });
  }
  const token = createToken(user.id);
  res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
});

// Projects CRUD
const projectSchema = z.object({ name: z.string().min(1), companyType: z.enum(['REAL_ESTATE','SOFTWARE','RETAIL']) });
app.get('/api/projects', authMiddleware, async (req: Request, res: Response) => {
  const userId = (req as any).userId as string;
  const projects = await prisma.project.findMany({ where: { ownerId: userId } });
  res.json({ projects });
});
app.post('/api/projects', authMiddleware, async (req: Request, res: Response) => {
  const parse = projectSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: 'invalid_input' });
  const userId = (req as any).userId as string;
  const project = await prisma.project.create({ data: { ...parse.data, ownerId: userId } });
  res.json({ project });
});

// Fetch a single project with details
app.get('/api/projects/:projectId', authMiddleware, async (req: Request, res: Response) => {
  const userId = (req as any).userId as string;
  const { projectId } = req.params;
  const project = await prisma.project.findFirst({
    where: { id: projectId, ownerId: userId },
    include: { departments: { include: { employees: true } } },
  });
  if (!project) return res.status(404).json({ error: 'not_found' });
  res.json({ project });
});

// Departments & Employees
const departmentSchema = z.object({ name: z.string().min(1) });
app.post('/api/projects/:projectId/departments', authMiddleware, async (req: Request, res: Response) => {
  const userId = (req as any).userId as string;
  const { projectId } = req.params;
  const parse = departmentSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: 'invalid_input' });
  // ensure ownership
  const proj = await prisma.project.findFirst({ where: { id: projectId, ownerId: userId } });
  if (!proj) return res.status(404).json({ error: 'not_found' });
  const department = await prisma.department.create({ data: { name: parse.data.name, projectId } });
  res.json({ department });
});

const employeeSchema = z.object({ fullName: z.string().min(1), role: z.string().optional(), performance: z.number().int().min(0).max(100).optional() });
app.post('/api/departments/:departmentId/employees', authMiddleware, async (req: Request, res: Response) => {
  const userId = (req as any).userId as string;
  const { departmentId } = req.params;
  const parse = employeeSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: 'invalid_input' });
  // ensure ownership via join
  const dept = await prisma.department.findFirst({ where: { id: departmentId, project: { ownerId: userId } } });
  if (!dept) return res.status(404).json({ error: 'not_found' });
  const employee = await prisma.employee.create({ data: { ...parse.data, departmentId } });
  res.json({ employee });
});

// Simple analytics: best performers per project
app.get('/api/projects/:projectId/analytics/top-performers', authMiddleware, async (req: Request, res: Response) => {
  const userId = (req as any).userId as string;
  const { projectId } = req.params;
  const proj = await prisma.project.findFirst({ where: { id: projectId, ownerId: userId }, include: { departments: { include: { employees: true } } } });
  if (!proj) return res.status(404).json({ error: 'not_found' });
  const employees = proj.departments.flatMap(d => d.employees);
  const top = employees.sort((a, b) => b.performance - a.performance).slice(0, 5);
  res.json({ top });
});

// Finalize project: send email with link to generated site
app.post('/api/projects/:projectId/finalize', authMiddleware, async (req: Request, res: Response) => {
  const userId = (req as any).userId as string;
  const { projectId } = req.params;
  const project = await prisma.project.findFirst({ where: { id: projectId, ownerId: userId }, include: { owner: true } });
  if (!project) return res.status(404).json({ error: 'not_found' });
  const link = `${WEB_BASE_URL}/site/${project.id}`;
  try {
    const transporter = getMailer();
    const info = await transporter.sendMail({
      to: project.owner.email,
      from: 'noreply@example.com',
      subject: 'Thank you — your company site is ready',
      text: `شكراً لاستخدام منصتنا يا ${project.owner.name}.\n\nرابط موقع شركتك: ${link}\n\nThank you for using our platform.\nYour company site link: ${link}`,
    });
    res.json({ ok: true, link, emailed: Boolean(SMTP_URL), info: SMTP_URL ? undefined : info });
  } catch (e: any) {
    res.status(500).json({ error: 'email_failed', message: e?.message ?? 'unknown', link });
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
