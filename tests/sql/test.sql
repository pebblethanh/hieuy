\set ON_ERROR_STOP on
-- data shaped like the old bug: user A has two "Đi làm" lists and a duplicated phrase
insert into auth.users values ('aaaaaaaa-0000-4000-8000-000000000001','a@x'), ('bbbbbbbb-0000-4000-8000-000000000002','b@x');
insert into categories values ('chao','Chào',0);
-- two existing entries, edited by hand (each has an example, as every real row does: later
-- migrations update them, and the examples check applies to any row they update)
insert into entries (id,category_id,kind,register,en,vi,use_note,examples) values
 ('chao-01','chao','c',1,'Hi','Chào','x','[["Hi!","Chào!"]]'),('chao-02','chao','c',1,'Yo','Ê','x','[["Yo!","Ê!"]]');
insert into lists (id,user_id,name,created_at) values
 ('11111111-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000001','Đi làm','2026-01-01'),
 ('11111111-0000-4000-8000-000000000002','aaaaaaaa-0000-4000-8000-000000000001','đi làm ','2026-01-02'),
 ('11111111-0000-4000-8000-000000000003','bbbbbbbb-0000-4000-8000-000000000002','Đi làm','2026-01-03');
insert into list_items values ('11111111-0000-4000-8000-000000000001','chao-01'),('11111111-0000-4000-8000-000000000002','chao-02'),('11111111-0000-4000-8000-000000000002','chao-01');
insert into my_phrases (user_id,vi,en,created_at) values
 ('aaaaaaaa-0000-4000-8000-000000000001','không gấp','No rush','2026-01-01'),
 ('aaaaaaaa-0000-4000-8000-000000000001','không gấp','No rush','2026-01-02'),
 ('aaaaaaaa-0000-4000-8000-000000000001','không gấp','',  '2026-01-03');
