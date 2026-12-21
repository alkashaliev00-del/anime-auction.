-- Anime Auction Draft: Supabase setup
-- Run this whole file in Supabase Dashboard > SQL Editor.

create table if not exists public.draft_rooms (
  code text primary key check (length(code) = 6),
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.draft_rooms enable row level security;

-- Prototype access: anyone with the 6-character room code can read/update that room.
-- Do not use this open policy for money, payments, or sensitive data.
drop policy if exists "draft rooms are readable" on public.draft_rooms;
create policy "draft rooms are readable" on public.draft_rooms
  for select to anon, authenticated using (true);

drop policy if exists "draft rooms can be created" on public.draft_rooms;
create policy "draft rooms can be created" on public.draft_rooms
  for insert to anon, authenticated with check (true);

drop policy if exists "draft rooms can be updated" on public.draft_rooms;
create policy "draft rooms can be updated" on public.draft_rooms
  for update to anon, authenticated using (true) with check (true);

-- Atomic auction action. A row lock prevents two simultaneous bids overwriting each other.
create or replace function public.draft_action(
  p_code text,
  p_player_id text,
  p_action text,
  p_amount integer default null,
  p_character jsonb default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.draft_rooms%rowtype;
  s jsonb;
  players jsonb;
  idx integer;
  other_idx integer;
  host_id text;
  turn_id text;
  high_id text;
  bid integer;
  pass_count integer;
  player_budget integer;
  team_count integer;
  winner_name text;
  char_name text;
  team jsonb;
  i integer;
begin
  select * into r from public.draft_rooms where code = upper(p_code) for update;
  if not found then raise exception 'Комната не найдена'; end if;
  s := r.state;
  players := s->'players';
  host_id := s->>'hostId';
  idx := -1;
  other_idx := -1;
  if jsonb_array_length(players) <> 2 then raise exception 'Ожидаем второго игрока'; end if;
  for i in 0..1 loop
    if players->i->>'id' = p_player_id then idx := i; else other_idx := i; end if;
  end loop;
  if idx = -1 then raise exception 'Ты не участник этой комнаты'; end if;
  turn_id := s->>'currentTurnId';
  high_id := s->>'highestBidderId';
  bid := coalesce((s->>'currentBid')::integer,0);
  pass_count := coalesce((s->>'passCount')::integer,0);
  player_budget := coalesce((players->idx->>'budget')::integer,0);
  team_count := jsonb_array_length(players->idx->'team');

  if p_action = 'start' then
    if p_player_id <> host_id then raise exception 'Только создатель комнаты может начать'; end if;
    if s->>'status' not in ('waiting','between') then raise exception 'Нельзя начать сейчас'; end if;
    if p_character is null then raise exception 'Персонаж не передан'; end if;
    if exists (select 1 from jsonb_array_elements(coalesce(s->'usedCharacters','[]'::jsonb)) u where u->>'name'=p_character->>'name' and u->>'anime'=p_character->>'anime') then
      raise exception 'Этот персонаж уже появлялся';
    end if;
    s := jsonb_set(s,'{usedCharacters}',coalesce(s->'usedCharacters','[]'::jsonb) || jsonb_build_array(jsonb_build_object('name',p_character->>'name','anime',p_character->>'anime')));
    s := jsonb_set(s,'{status}','"auction"');
    s := jsonb_set(s,'{currentCharacter}',p_character);
    s := jsonb_set(s,'{currentBid}','0');
    s := jsonb_set(s,'{highestBidderId}','null'::jsonb);
    s := jsonb_set(s,'{currentTurnId}',to_jsonb(host_id));
    s := jsonb_set(s,'{passCount}','0');
    s := jsonb_set(s,'{round}',to_jsonb(coalesce((s->>'round')::integer,0)+1));
  elsif p_action = 'next' then
    if p_player_id <> host_id then raise exception 'Следующего персонажа выбирает создатель комнаты'; end if;
    if s->>'status' <> 'between' then raise exception 'Сначала заверши текущий аукцион'; end if;
    if p_character is null then raise exception 'Персонаж не передан'; end if;
    if exists (select 1 from jsonb_array_elements(coalesce(s->'usedCharacters','[]'::jsonb)) u where u->>'name'=p_character->>'name' and u->>'anime'=p_character->>'anime') then
      raise exception 'Этот персонаж уже появлялся';
    end if;
    if jsonb_array_length(players->0->'team') >= 5 and jsonb_array_length(players->1->'team') >= 5 then
      s := jsonb_set(s,'{status}','"finished"');
    else
      s := jsonb_set(s,'{usedCharacters}',coalesce(s->'usedCharacters','[]'::jsonb) || jsonb_build_array(jsonb_build_object('name',p_character->>'name','anime',p_character->>'anime')));
      s := jsonb_set(s,'{status}','"auction"');
      s := jsonb_set(s,'{currentCharacter}',p_character);
      s := jsonb_set(s,'{currentBid}','0');
      s := jsonb_set(s,'{highestBidderId}','null'::jsonb);
      s := jsonb_set(s,'{currentTurnId}',to_jsonb(host_id));
      s := jsonb_set(s,'{passCount}','0');
      s := jsonb_set(s,'{round}',to_jsonb(coalesce((s->>'round')::integer,0)+1));
    end if;
  elsif p_action = 'bid' then
    if s->>'status' <> 'auction' then raise exception 'Сейчас нет активного аукциона'; end if;
    if turn_id <> p_player_id then raise exception 'Сейчас ход другого игрока'; end if;
    if team_count >= 5 then raise exception 'Все слоты уже заполнены'; end if;
    if p_amount is null or p_amount <= bid then raise exception 'Новая ставка должна быть выше текущей'; end if;
    if p_amount > player_budget then raise exception 'Недостаточно бюджета'; end if;
    s := jsonb_set(s,'{currentBid}',to_jsonb(p_amount));
    s := jsonb_set(s,'{highestBidderId}',to_jsonb(p_player_id));
    s := jsonb_set(s,'{currentTurnId}',to_jsonb(players->other_idx->>'id'));
    s := jsonb_set(s,'{passCount}','0');
  elsif p_action = 'pass' then
    if s->>'status' <> 'auction' then raise exception 'Сейчас нет активного аукциона'; end if;
    if turn_id <> p_player_id then raise exception 'Сейчас ход другого игрока'; end if;
    if high_id is not null and high_id <> '' then
      -- Award the character to the highest bidder.
      for i in 0..1 loop
        if players->i->>'id' = high_id then
          team := players->i->'team';
          char_name := coalesce(s->'currentCharacter'->>'name','Character');
          team := team || jsonb_build_array(jsonb_build_object(
            'name',char_name,
            'anime',coalesce(s->'currentCharacter'->>'anime','Anime'),
            'image',coalesce(s->'currentCharacter'->>'image',''),
            'price',bid
          ));
          players := jsonb_set(players,array[i::text,'team'],team);
          players := jsonb_set(players,array[i::text,'budget'],to_jsonb((players->i->>'budget')::integer-bid));
          winner_name := players->i->>'name';
        end if;
      end loop;
      s := jsonb_set(s,'{players}',players);
      s := jsonb_set(s,'{status}','"between"');
      s := jsonb_set(s,'{lastResult}',jsonb_build_object('name',char_name,'winnerName',winner_name,'price',bid));
      s := jsonb_set(s,'{currentTurnId}','null'::jsonb);
    else
      if pass_count >= 1 then
        s := jsonb_set(s,'{status}','"between"');
        s := jsonb_set(s,'{lastResult}',jsonb_build_object('name',coalesce(s->'currentCharacter'->>'name','Character'),'winnerName','Никто','price',0));
        s := jsonb_set(s,'{currentTurnId}','null'::jsonb);
      else
        s := jsonb_set(s,'{passCount}','1');
        s := jsonb_set(s,'{currentTurnId}',to_jsonb(players->other_idx->>'id'));
      end if;
    end if;
  elsif p_action = 'free' then
    if s->>'status' <> 'auction' or turn_id <> p_player_id then raise exception 'Сейчас не твой ход'; end if;
    if player_budget <> 0 then raise exception 'Бесплатный выбор доступен только при нулевом бюджете'; end if;
    if team_count >= 5 then raise exception 'Все слоты уже заполнены'; end if;
    team := players->idx->'team';
    team := team || jsonb_build_array(jsonb_build_object(
      'name',coalesce(s->'currentCharacter'->>'name','Character'),
      'anime',coalesce(s->'currentCharacter'->>'anime','Anime'),
      'image',coalesce(s->'currentCharacter'->>'image',''),
      'price',0
    ));
    players := jsonb_set(players,array[idx::text,'team'],team);
    s := jsonb_set(s,'{players}',players);
    s := jsonb_set(s,'{status}','"between"');
    s := jsonb_set(s,'{lastResult}',jsonb_build_object('name',coalesce(s->'currentCharacter'->>'name','Character'),'winnerName',players->idx->>'name','price',0));
    s := jsonb_set(s,'{currentTurnId}','null'::jsonb);
  else
    raise exception 'Неизвестное действие';
  end if;

  if s->>'status' = 'between' and jsonb_array_length(s->'players'->0->'team') >= 5 and jsonb_array_length(s->'players'->1->'team') >= 5 then
    s := jsonb_set(s,'{status}','"finished"');
  end if;
  update public.draft_rooms set state=s, updated_at=now() where code=upper(p_code);
  return s;
end;
$$;

grant execute on function public.draft_action(text,text,text,integer,jsonb) to anon, authenticated;

-- Enable realtime updates for the room table.
do $$
begin
  alter publication supabase_realtime add table public.draft_rooms;
exception when duplicate_object then null;
when undefined_object then null;
end $$;


-- Safely attach optional artwork without overwriting concurrent bids or turn changes.
create or replace function public.set_current_character_image(
  p_code text, p_name text, p_anime text, p_image text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.draft_rooms%rowtype;
  s jsonb;
begin
  select * into r from public.draft_rooms where code=upper(p_code) for update;
  if not found then raise exception 'Комната не найдена'; end if;
  s := r.state;
  if s->>'status'='auction'
     and s->'currentCharacter'->>'name'=p_name
     and s->'currentCharacter'->>'anime'=p_anime then
    s := jsonb_set(s,'{currentCharacter,image}',to_jsonb(coalesce(p_image,'')),true);
    update public.draft_rooms set state=s, updated_at=now() where code=upper(p_code);
  end if;
  return s;
end;
$$;

grant execute on function public.set_current_character_image(text,text,text,text) to anon, authenticated;
