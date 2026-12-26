-- v0.1.0-beta.8 submission integrity and staff permissions (26 Dec 2026).
--
-- Apply before the beta.8 app is deployed. The beta.7 app keeps working with
-- this schema: the values it sends for the fields below are replaced.

begin;

-- ============================================================
-- 1. The database sets a submission's record fields
-- ============================================================
-- The upload form runs in the browser, so its dates, version, size and path
-- could be changed by the person uploading. For any signed-in caller they now
-- come from the database and from the stored file. SQL and service-role
-- writes have no auth.uid() and are left as they are.
--
-- Triggers of the same kind run in name order: this one must sort after
-- sync_submission_case_id, which fills in case_id.

create or replace function private.validate_submission_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_metadata jsonb;
begin
  if v_user_id is null then
    return new;
  end if;

  if new.file_path is distinct from concat_ws(
       '/', new.case_id, new.id, nullif(split_part(new.file_path, '/', 3), '')
     )
     or split_part(new.file_path, '/', 3) = '' then
    raise exception 'The file path does not belong to this submission.'
      using errcode = 'check_violation';
  end if;

  select o.metadata
  into v_metadata
  from storage.objects o
  where o.bucket_id = 'submissions'
    and o.name = new.file_path
    and o.owner_id = v_user_id::text;

  if not found then
    raise exception 'The submission file has not been uploaded by this account.'
      using errcode = 'check_violation';
  end if;

  new.uploaded_by := v_user_id;
  new.created_at := now();
  new.submitted_at := now();
  new.original_date := (now() at time zone 'America/Santiago')::date;
  new.file_size_bytes :=
    coalesce((v_metadata ->> 'size')::bigint, new.file_size_bytes);
  new.file_type := coalesce(v_metadata ->> 'mimetype', new.file_type);

  -- Two uploads of the same title wait for each other, so each gets its own
  -- version.
  perform pg_advisory_xact_lock(
    hashtextextended(new.case_id::text || '/' || new.title, 0)
  );

  select coalesce(max(s.version), 0) + 1
  into new.version
  from public.submissions s
  where s.case_id = new.case_id
    and s.title = new.title;

  return new;
end;
$$;

revoke execute on function private.validate_submission_insert()
  from public, anon, authenticated;

drop trigger if exists validate_submission_insert on public.submissions;

create trigger validate_submission_insert
before insert on public.submissions
for each row
execute function private.validate_submission_insert();

-- ============================================================
-- 2. Who may create submissions
-- ============================================================
-- Students create case-level records only (student_id is null), as for
-- milestones. The legacy policy for files under <student_id>/ is replaced: no
-- such file exists and the trigger above requires <case_id>/<id>/<name>.

drop policy if exists "Users can create permitted submissions"
on public.submissions;

drop policy if exists "Global supervisor can create submissions"
on public.submissions;

create policy "Global supervisor can create submissions"
on public.submissions
for insert
to authenticated
with check (
  (select private.is_admin())
  and uploaded_by = (select auth.uid())
);

drop policy if exists "Case members create case submissions"
on public.submissions;

create policy "Case members create case submissions"
on public.submissions
for insert
to authenticated
with check (
  case_id is not null
  and student_id is null
  and private.is_case_member(case_id)
  and uploaded_by = (select auth.uid())
);

drop policy if exists "Assigned staff can create case submissions"
on public.submissions;

create policy "Assigned staff can create case submissions"
on public.submissions
for insert
to authenticated
with check (
  case_id is not null
  and private.is_case_staff(case_id)
  and uploaded_by = (select auth.uid())
);

-- ============================================================
-- 3. File access follows the submission record
-- ============================================================
-- Access was decided by the case ID in the file's path. Merging a student
-- into a group deletes their old case, so their earlier files became
-- unreachable to the group and its staff. Access now follows the submission
-- that records the file, wherever that submission is moved.

create or replace function private.can_read_submission_file(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.submissions s
    where s.file_path = p_name
      and private.can_access_submission(s.id)
  );
$$;

revoke execute on function private.can_read_submission_file(text)
  from public, anon;

grant execute on function private.can_read_submission_file(text)
  to authenticated;

drop policy if exists "Case users read case submission files"
on storage.objects;

drop policy if exists "Users can read permitted submission files"
on storage.objects;

drop policy if exists "Users read files of accessible submissions"
on storage.objects;

-- The last branch lets an uploader see their own file until its record
-- exists, which removing it after a failed upload needs.
create policy "Users read files of accessible submissions"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'submissions'
  and (
    (select private.is_admin())
    or private.can_read_submission_file(name)
    or (
      owner_id = (select auth.uid())::text
      and not private.submission_file_exists(name)
    )
  )
);

drop policy if exists "Users can upload permitted submission files"
on storage.objects;

drop function if exists private.can_access_case_storage_path(text);

-- ============================================================
-- 4. Staff permissions on meetings and milestones
-- ============================================================
-- Assigned staff add and edit both. They delete only meetings they created;
-- milestones do not record an author, so only the global supervisor deletes
-- them. Reading is covered by the "Case members read ..." policies, which
-- include staff.

drop policy if exists "Assigned staff can manage case meetings"
on public.meetings;

drop policy if exists "Assigned staff can create case meetings"
on public.meetings;

create policy "Assigned staff can create case meetings"
on public.meetings
for insert
to authenticated
with check (
  case_id is not null
  and private.is_case_staff(case_id)
  and created_by = (select auth.uid())
);

drop policy if exists "Assigned staff can update case meetings"
on public.meetings;

create policy "Assigned staff can update case meetings"
on public.meetings
for update
to authenticated
using (case_id is not null and private.is_case_staff(case_id))
with check (case_id is not null and private.is_case_staff(case_id));

drop policy if exists "Assigned staff can delete own case meetings"
on public.meetings;

create policy "Assigned staff can delete own case meetings"
on public.meetings
for delete
to authenticated
using (
  case_id is not null
  and private.is_case_staff(case_id)
  and created_by = (select auth.uid())
);

drop policy if exists "Assigned staff can manage case milestones"
on public.milestones;

drop policy if exists "Assigned staff can create case milestones"
on public.milestones;

create policy "Assigned staff can create case milestones"
on public.milestones
for insert
to authenticated
with check (case_id is not null and private.is_case_staff(case_id));

drop policy if exists "Assigned staff can update case milestones"
on public.milestones;

create policy "Assigned staff can update case milestones"
on public.milestones
for update
to authenticated
using (case_id is not null and private.is_case_staff(case_id))
with check (case_id is not null and private.is_case_staff(case_id));

-- ============================================================
-- 5. Columns that signed-in users may update
-- ============================================================
-- RLS decides which rows can be updated; these grants limit the columns to
-- those the portal edits. Authorship, case links, file details, roles and
-- email addresses change only through triggers, RPCs and Edge Functions,
-- which do not run as authenticated.

revoke update on public.meetings from authenticated;
grant update (scheduled_at, notes, updated_at)
  on public.meetings to authenticated;

revoke update on public.milestones from authenticated;
grant update (
  title, description, target_date, status, completed_at, updated_at
) on public.milestones to authenticated;

revoke update on public.submissions from authenticated;
grant update (submitted_at, original_date)
  on public.submissions to authenticated;

revoke update on public.feedback from authenticated;
grant update (feedback_text, updated_at)
  on public.feedback to authenticated;

revoke update on public.profiles from authenticated;
grant update (full_name, updated_at)
  on public.profiles to authenticated;

-- ============================================================
-- 6. Evaluate auth.uid() once per query
-- ============================================================
-- Same rules as before; the subquery stops Postgres from calling auth.uid()
-- for every row (database linter 0003).

alter policy "Assigned staff can create feedback"
on public.feedback
with check (
  author_id = (select auth.uid())
  and private.is_case_staff_for_submission(submission_id)
);

alter policy "Assigned staff can update own feedback"
on public.feedback
using (
  author_id = (select auth.uid())
  and private.is_case_staff_for_submission(submission_id)
)
with check (
  author_id = (select auth.uid())
  and private.is_case_staff_for_submission(submission_id)
);

alter policy "Global supervisor can create access invitations"
on public.access_invitations
with check (
  private.is_global_supervisor()
  and created_by = (select auth.uid())
);

-- ============================================================
-- 7. Indexes for foreign keys (database linter 0001)
-- ============================================================

create index if not exists access_invitations_created_by_idx
  on public.access_invitations (created_by);

create index if not exists feedback_author_id_idx
  on public.feedback (author_id);

create index if not exists meetings_case_id_student_id_idx
  on public.meetings (case_id, student_id);

create index if not exists meetings_created_by_idx
  on public.meetings (created_by);

create index if not exists milestones_case_id_student_id_idx
  on public.milestones (case_id, student_id);

create index if not exists submissions_case_id_student_id_idx
  on public.submissions (case_id, student_id);

create index if not exists submissions_uploaded_by_idx
  on public.submissions (uploaded_by);

commit;
