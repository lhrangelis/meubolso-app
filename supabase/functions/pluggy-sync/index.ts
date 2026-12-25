import { sync } from '../_shared/pluggy.ts';
type Env = (name: string) => string | undefined;
declare const Deno: {
  env: { get: Env };
  serve: (handler: (request: Request) => Promise<Response>) => void;
};

export { sync };
if (typeof Deno !== 'undefined') Deno.serve(req => sync(req, name => Deno.env.get(name)));
