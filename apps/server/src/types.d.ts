declare namespace NodeJS {
  interface ProcessEnv {
    DATABASE_URL?: string;
    JWT_SECRET?: string;
    CLIENT_ORIGIN?: string;
    SMTP_URL?: string;
    PORT?: string;
  }
}
