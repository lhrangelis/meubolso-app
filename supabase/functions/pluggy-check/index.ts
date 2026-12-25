import { check } from '../_shared/pluggy.ts';
type Env = (name: string) => string | undefined;
declare const Deno: {
  env: { get: Env };
  serve: (handler: (request: Request) => Promise<Response>) => void;
};

export { check };
if (typeof Deno !== 'undefined') Deno.serve(req => check(req, name => Deno.env.get(name)));
