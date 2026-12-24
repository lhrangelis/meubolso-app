begin;
-- Apoio às referências compostas e à listagem dos espaços do titular.
alter table financas.links add column id uuid default gen_random_uuid() primary key;

create index cards_by_account on financas.cards (owner, account);
create index categories_by_parent on financas.categories (owner, parent);
create index goals_by_account on financas.goals (owner, account);
create index links_by_account on financas.links (owner, account);
create index links_by_card on financas.links (owner, card);
create index links_by_budget on financas.links (owner, month, category);
create index memberships_by_owner on financas.members (owner, workspace_id);
create index workspaces_by_admin on financas.workspaces (admin);

-- Acesso exclusivamente mediado por space_command, inclusive após novos grants.
create policy invites_rpc_only on financas.invites as restrictive
  for all to anon, authenticated using (false) with check (false);
commit;
