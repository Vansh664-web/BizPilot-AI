declare global {
  namespace Express {
    interface Request {
      auth?: import('./context').AuthInfo;
      ctx?: import('./context').RequestContext;
    }
  }
}

export {};
