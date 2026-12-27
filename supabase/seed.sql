-- LOCAL ONLY. Made-up people and records, put in after the migrations by "supabase start"
-- (the first time) and "supabase db reset" (every time). It never reaches the live database.
-- Everyone's password is: rxpharmily

-- Everything below has fixed ids, so a link or a test finds the same record after a reset.
create function pg_temp.id(n int) returns uuid language sql immutable as
  $$ select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

-- ---------------------------------------------------------------------------- People
create temp table people (n int, email text, name text, profession text, region text, phone text) on commit preserve rows;
insert into people values
  (1, 'superadmin@example.com', 'Adwoa Superadmin', null,         'Greater Accra', null),
  (2, 'admin@example.com',      'Kojo Admin',       null,         'Greater Accra', null),
  (3, 'buyer@example.com',      'Ama Boateng',      'Pharmacist', 'Greater Accra', '+233240000003'),
  (4, 'supplier@example.com',   'Kofi Mensah',      'Pharmacist', 'Ashanti',       '+233240000004'),
  (5, 'staff@example.com',      'Esi Owusu',        'Technician', 'Greater Accra', '+233240000005'),
  (6, 'jobseeker@example.com',  'Yaw Darko',        'Pharmacist', 'Volta',         '+233240000006'),
  (7, 'new@example.com',        'Naa Adjei',        null,         null,            null);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', pg_temp.id(n), 'authenticated', 'authenticated', email,
  extensions.crypt('rxpharmily', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}',
  jsonb_build_object('full_name', name, 'terms_accepted', 'true', 'terms_version', '1.0'),
  now() - interval '90 days', now(), '', '', '', ''
from people;

insert into auth.identities (user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select pg_temp.id(n), pg_temp.id(n)::text, 'email', jsonb_build_object('sub', pg_temp.id(n)::text, 'email', email), now(), now(), now()
from people;

-- A trigger made their profiles. Verifying, and making someone an admin, is guarded, so the guards rest meanwhile.
set session_replication_role = replica;
update public.profiles p set
  region = q.region, phone = q.phone, created_at = now() - interval '90 days',
  -- Esi's phone still has to be confirmed, for trying that.
  phone_verified_at = case when q.phone is not null and q.n <> 5 then now() end, phone_admin_approved = q.phone is not null,
  profession = q.profession::public.user_profession,
  role = case q.profession when 'Pharmacist' then 'Pharmacist' when 'Technician' then 'Pharmacy Technician' else 'Other' end::public.user_role,
  license_number = case when q.profession = 'Pharmacist' then 'PA 0000' || q.n end,
  kyc_status = case when q.profession is not null or q.n < 3 then 'verified' else 'unverified' end::public.kyc_status,
  kyc_reviewed_at = case when q.profession is not null then now() - interval '80 days' end,
  account_role = case q.n when 1 then 'superadmin' when 2 then 'admin' else 'user' end::public.account_role,
  roles = case
    when q.n = 1 then array['public', 'superadmin'] when q.n = 2 then array['public', 'admin']
    when q.profession = 'Pharmacist' then array['public', 'pharmacist'] when q.profession = 'Technician' then array['public', 'pss']
    else array['public'] end
from people q where p.id = pg_temp.id(q.n);
set session_replication_role = origin;

-- ---------------------------------------------------------------------------- Facilities
insert into public.organizations (id, name, type, registration_number, headquarters_location, region, email, phone, admin_user_id, kyc_status) values
  (pg_temp.id(20), 'Coastline Health Group', 'Healthcare Group', 'CHG-0001', 'Accra', 'Greater Accra', 'office@coastline.example', '+233300000020', pg_temp.id(3), 'verified');

insert into public.facilities (id, name, type, location, region, address, phone, email, registration_number, organization_id, admin_user_id, kyc_status, latitude, longitude, insurance_accepted, delivery_options) values
  (pg_temp.id(10), 'Ridgeview Pharmacy', '{Retail Pharmacy}', 'Accra', 'Greater Accra', '12 Ridge Road', '+233300000010', 'desk@ridgeview.example', 'RP-0010', pg_temp.id(20), pg_temp.id(3), 'verified', 5.5600, -0.2010, '{NHIS}', '{Pickup}'),
  (pg_temp.id(11), 'Harbour Chemists', '{Wholesale Distributor}', 'Kumasi', 'Ashanti', '4 Harbour Street', '+233300000011', 'sales@harbour.example', 'HC-0011', null, pg_temp.id(4), 'verified', 6.6880, -1.6240, '{}', '{Pickup,Courier Delivery}'),
  (pg_temp.id(12), 'Lakeside Clinic', '{Clinic}', 'Ho', 'Volta', '1 Lake View', '+233300000012', 'info@lakeside.example', 'LC-0012', null, pg_temp.id(4), 'unverified', null, null, '{}', '{}');

insert into public.facility_memberships (facility_id, user_id, role) values
  (pg_temp.id(10), pg_temp.id(3), 'Owner'), (pg_temp.id(11), pg_temp.id(4), 'Owner'),
  (pg_temp.id(12), pg_temp.id(4), 'Owner'), (pg_temp.id(10), pg_temp.id(5), 'Member')
on conflict do nothing;
insert into public.organization_memberships (organization_id, user_id, role) values (pg_temp.id(20), pg_temp.id(3), 'Admin') on conflict do nothing;

-- ---------------------------------------------------------------------------- Medicines
insert into public.products (id, name, generic_name, strength, dosage_form, category, default_unit, pack_size) values
  (pg_temp.id(101), 'Amoxicillin 500 mg capsules', 'Amoxicillin', '500 mg', 'Capsule', 'Antibiotics', 'Box', 100),
  (pg_temp.id(102), 'Azithromycin 500 mg tablets', 'Azithromycin', '500 mg', 'Tablet', 'Antibiotics', 'Box', 3),
  (pg_temp.id(103), 'Paracetamol 500 mg tablets', 'Paracetamol', '500 mg', 'Tablet', 'Analgesics & Pain Relief', 'Box', 100),
  (pg_temp.id(104), 'Artemether/lumefantrine 20/120 mg', 'Artemether, lumefantrine', '20/120 mg', 'Tablet', 'Antimalarials', 'Box', 24),
  (pg_temp.id(105), 'Metformin 500 mg tablets', 'Metformin', '500 mg', 'Tablet', 'Antidiabetics', 'Box', 28),
  (pg_temp.id(106), 'Amlodipine 10 mg tablets', 'Amlodipine', '10 mg', 'Tablet', 'Antihypertensives', 'Box', 28),
  (pg_temp.id(107), 'ORS sachets', 'Oral rehydration salts', null, 'Sachet', 'Gastrointestinal', 'Pack', 20),
  (pg_temp.id(108), 'Ceftriaxone 1 g injection', 'Ceftriaxone', '1 g', 'Injection', 'Antibiotics', 'Vial', 1),
  (pg_temp.id(109), 'Salbutamol inhaler 100 mcg', 'Salbutamol', '100 mcg', 'Inhaler', 'Respiratory', 'Piece', 1),
  (pg_temp.id(110), 'Amoxicillin 500mg caps', 'Amoxicillin', '500 mg', 'Capsule', 'Antibiotics', 'Capsule', null);
insert into public.formulary_requests (id, product_name, category, default_unit, notes, created_by) values
  (pg_temp.id(120), 'Rivaroxaban 20 mg tablets', 'Cardiovascular', 'Box', 'Asked for twice a week.', pg_temp.id(3));
insert into public.price_templates (id, facility_id, title, file_name) values (pg_temp.id(130), pg_temp.id(11), 'Wholesale prices', 'wholesale.csv');
insert into public.price_template_items (price_template_id, product, rate, unit) values
  (pg_temp.id(130), 'Amoxicillin 500 mg capsules', 85, 'Box'), (pg_temp.id(130), 'Paracetamol 500 mg tablets', 22.5, 'Box'), (pg_temp.id(130), 'ORS sachets', 18, 'Pack');

-- ---------------------------------------------------------------------------- Marketplace
insert into public.rxrfqs (id, code, facility_id, description, categories, submission_deadline, delivery_date, comment, status, published_at, created_by) values
  (pg_temp.id(200), 'RFQ-TEST-1', pg_temp.id(10), 'Quarterly antibiotics restock', '{Medications}', now() + interval '10 days', now() + interval '20 days', 'Delivery before noon, please.', 'published', now() - interval '1 day', pg_temp.id(3)),
  (pg_temp.id(201), 'RFQ-TEST-2', pg_temp.id(10), 'Pain relief for January', '{Medications}', now() + interval '5 days', now() + interval '15 days', '', 'published', now(), pg_temp.id(3)),
  (pg_temp.id(202), 'RFQ-TEST-3', pg_temp.id(10), 'Inhalers, not sent yet', '{Medications}', now() + interval '14 days', now() + interval '21 days', '', 'draft', null, pg_temp.id(3));
insert into public.rxrfq_items (id, rxrfq_id, product_id, quantity, uom, allow_alternatives) values
  (pg_temp.id(210), pg_temp.id(200), pg_temp.id(101), 40, 'Box', true), (pg_temp.id(211), pg_temp.id(200), pg_temp.id(108), 60, 'Vial', false),
  (pg_temp.id(212), pg_temp.id(201), pg_temp.id(103), 100, 'Box', true), (pg_temp.id(213), pg_temp.id(202), pg_temp.id(109), 12, 'Piece', false);
insert into public.rxrfq_responses (id, rxrfq_id, vendor_facility_id, status, quote_valid_until, estimated_delivery_date, payment_terms, vendor_comment, total_items_amount, total_required_costs, grand_total, created_by) values
  (pg_temp.id(220), pg_temp.id(200), pg_temp.id(11), 'draft', now() + interval '30 days', now() + interval '14 days', '30 days', 'We can deliver in two parts.', 4300, 120, 4420, pg_temp.id(4));
insert into public.rxrfq_response_items (response_id, rfq_item_id, product_id, quantity, rate, amount) values
  (pg_temp.id(220), pg_temp.id(210), pg_temp.id(101), 40, 85, 3400), (pg_temp.id(220), pg_temp.id(211), pg_temp.id(108), 60, 15, 900);
insert into public.rxrfq_additional_costs (response_id, cost_type, description, amount, is_required) values (pg_temp.id(220), 'delivery', 'Delivery to Accra', 120, true);
update public.rxrfq_responses set status = 'submitted', submitted_at = now() where id = pg_temp.id(220);

insert into public.mediscope_requests (id, code, facility_id, product, comment, status, submission_deadline, published_at, created_by) values
  (pg_temp.id(300), 'MED-TEST-1', pg_temp.id(10), 'Enoxaparin 40 mg injection', 'For a patient who waits.', 'published', now() + interval '7 days', now(), pg_temp.id(3)),
  (pg_temp.id(301), 'MED-TEST-2', pg_temp.id(11), 'Insulin glargine pens', null, 'published', now() + interval '9 days', now(), pg_temp.id(4));
insert into public.mediscope_responses (id, request_id, vendor_facility_id, availability, facility_where_available, cost, comment, created_by) values
  (pg_temp.id(310), pg_temp.id(300), pg_temp.id(11), 'partial', 'Harbour Chemists', 61.5, 'Four left.', pg_temp.id(4));

insert into public.donations (id, code, facility_id, categories, comment, created_by) values
  (pg_temp.id(400), 'DON-TEST-1', pg_temp.id(11), '{Gastrointestinal}', 'Short dated, but fine.', pg_temp.id(4));
insert into public.donation_items (id, donation_id, product, quantity, uom, batch, expiry_date) values
  (pg_temp.id(410), pg_temp.id(400), 'ORS sachets', 50, 'Pack', 'B-01', current_date + 120), (pg_temp.id(411), pg_temp.id(400), 'Zinc 20 mg tablets', 30, 'Box', 'B-02', current_date + 90);
insert into public.donation_responses (id, donation_id, responder_facility_id, comment, created_by) values
  (pg_temp.id(420), pg_temp.id(400), pg_temp.id(10), 'We can collect on Friday.', pg_temp.id(3));
insert into public.donation_response_items (response_id, donation_item_id, product, requested_quantity) values (pg_temp.id(420), pg_temp.id(410), 'ORS sachets', 10);

insert into public.jobs (id, title, facility_id, is_custom, location, job_type, salary_range, requirements, description, categories, application_deadline, posted_by) values
  (pg_temp.id(500), 'Locum pharmacist, weekends', pg_temp.id(10), false, 'Accra', 'Locum Shift', 'GHS 400 a day', '{A valid licence}', 'Two weekends in January.', '{Locum / Relief}', now() + interval '12 days', pg_temp.id(3));
insert into public.job_applications (id, job_id, applicant_id, cover_note) values (pg_temp.id(510), pg_temp.id(500), pg_temp.id(6), 'I can start on Saturday.');

insert into public.payments (id, reference, status, amount_due, amount_paid, initiated_by, paid_at) values
  (pg_temp.id(600), 'PAY-TEST-1', 'paid', 500, 500, pg_temp.id(4), now()), (pg_temp.id(601), 'PAY-TEST-2', 'pending', 150, null, pg_temp.id(4), null);
insert into public.ads (id, advertiser_id, title, text, category, status, plan_id, plan_name, plan_duration_days, plan_price, payment_id, starts_at, expires_at) values
  (pg_temp.id(610), pg_temp.id(4), 'Vaccine fridges in stock', 'Holds its cold for 30 hours without power.', 'equipment', 'pending', 'plan-30', '30-Day Featured', 30, 500, pg_temp.id(600), null, null),
  (pg_temp.id(611), pg_temp.id(4), 'Cough syrup, new pack', 'Now in 200 ml.', 'medication', 'pending', 'plan-7', '7-Day Basic', 7, 150, pg_temp.id(601), null, null);
-- On air, so they take turns on Home.
insert into public.payments (id, reference, status, amount_due, amount_paid, initiated_by, paid_at)
  select pg_temp.id(600 + n), 'PAY-TEST-' || (n + 1), 'paid', price, price, pg_temp.id(person), now()
  from (values (2, 500, 4), (3, 1200, 3), (4, 150, 4), (5, 150, 3), (6, 150, 4), (7, 150, 3)) as paid (n, price, person);
insert into public.ads (id, advertiser_id, title, text, category, status, plan_id, plan_name, plan_duration_days, plan_price, payment_id, starts_at, expires_at) values
  (pg_temp.id(612), pg_temp.id(4), 'Same-day delivery in Kumasi', 'Order before noon and we bring it the same day. Cold chain on request.', 'service', 'approved', 'plan-30', '30-Day Featured', 30, 500, pg_temp.id(602), now(), now() + interval '30 days'),
  (pg_temp.id(613), pg_temp.id(3), 'Good storage practice course', 'Two Saturdays online, with a certificate at the end.', 'service', 'approved', 'plan-90', '90-Day Premium', 90, 1200, pg_temp.id(603), now(), now() + interval '90 days'),
  (pg_temp.id(614), pg_temp.id(4), 'Dosette boxes in bulk', 'Seven days, four times a day. From 20 pieces.', 'equipment', 'approved', 'plan-7', '7-Day Basic', 7, 150, pg_temp.id(604), now(), now() + interval '60 days'),
  (pg_temp.id(615), pg_temp.id(3), 'Digital blood pressure monitors', 'With a two year warranty and free batteries.', 'equipment', 'approved', 'plan-7', '7-Day Basic', 7, 150, pg_temp.id(605), now(), now() + interval '60 days'),
  (pg_temp.id(616), pg_temp.id(4), 'Shelves, fitted in a day', 'We measure for free in Accra and Kumasi.', 'equipment', 'approved', 'plan-7', '7-Day Basic', 7, 150, pg_temp.id(606), now(), now() + interval '60 days'),
  (pg_temp.id(617), pg_temp.id(3), 'Stock counting service', 'We count at night, so you stay open.', 'service', 'approved', 'plan-7', '7-Day Basic', 7, 150, pg_temp.id(607), now(), now() + interval '60 days');

-- ---------------------------------------------------------------------------- Community, help and tools
insert into public.posts (id, author_id, type, text, created_at) values
  (pg_temp.id(700), pg_temp.id(4), 'text', 'Which wholesaler still has oral rehydration salts?', now() - interval '3 hours'),
  (pg_temp.id(701), pg_temp.id(3), 'poll', '', now() - interval '1 day');
insert into public.polls (id, post_id, question, closes_at) values (pg_temp.id(710), pg_temp.id(701), 'When do you count your stock?', now() + interval '6 days');
insert into public.poll_options (poll_id, label) values (pg_temp.id(710), 'Every week'), (pg_temp.id(710), 'Every month'), (pg_temp.id(710), 'Once a year');
insert into public.comments (post_id, author_id, text) values (pg_temp.id(700), pg_temp.id(3), 'Harbour Chemists had some on Monday.');

insert into public.pharmacist_questions (id, category, medication_name, question, created_by) values
  (pg_temp.id(800), 'Dosage & Administration', 'Amoxicillin', 'Should I take it with food?', pg_temp.id(7));
insert into public.consult_requests (id, code, category, subject, description, created_by) values
  (pg_temp.id(801), 'CON-TEST-1', 'New Facility Setup', 'Opening a second branch', 'What do I need first?', pg_temp.id(3));
insert into public.report_tickets (id, type, subject, description, created_by) values
  (pg_temp.id(802), 'bug', 'The list jumps', 'When I scroll back up in RxRFQs.', pg_temp.id(5));
insert into public.rxlink_requests (id, code, comment, created_by) values (pg_temp.id(803), 'RXL-TEST-1', 'The generic version is fine.', pg_temp.id(7));
insert into public.vital_readings (user_id, type, systolic, diastolic, pulse, recorded_at) values
  (pg_temp.id(7), 'blood_pressure', 128, 82, 71, now() - interval '9 days'), (pg_temp.id(7), 'blood_pressure', 124, 80, 69, now() - interval '2 days');
insert into public.facility_membership_requests (facility_id, requested_by) values (pg_temp.id(10), pg_temp.id(6));
