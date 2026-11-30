#!/usr/bin/env python3
"""Build additive demo SQL and real CV files. Never runs SQL or resets existing data.
Usage: python build-demo-data.py --catalog <catalog.json> --output <private-output-dir>
Catalog must contain skills, categories and an optional techcorp job/employer/company.
All records use stable UUIDs; ON CONFLICT DO NOTHING preserves later demo actions.
Requires reportlab. Generated credentials/SQL are private and must not be committed.
"""
import argparse,datetime as dt,json,os,secrets,uuid
from functools import partial
from reportlab.pdfgen import canvas
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer
from reportlab.lib.styles import getSampleStyleSheet,ParagraphStyle
from reportlab.lib.colors import HexColor
p=argparse.ArgumentParser();p.add_argument('--catalog',required=True);p.add_argument('--output',required=True);a=p.parse_args()
out=Path(a.output);out.mkdir(parents=True,exist_ok=True);os.chmod(out,0o700)
cat=json.loads(Path(a.catalog).read_text());ns=uuid.UUID('cc65e224-7683-4b46-8b2d-1b0da5db07cd')
def uid(x):return str(uuid.UUID(bytes=uuid.uuid5(ns,x).bytes,version=4))
def val(x):
 if x is None:return 'NULL'
 if isinstance(x,bool):return 'true' if x else 'false'
 if isinstance(x,(int,float)):return str(x)
 if isinstance(x,(dict,list)):return "'"+json.dumps(x,ensure_ascii=False).replace("'","''")+"'::jsonb"
 return "'"+str(x).replace("'","''")+"'"
rows=[];manifest={};now=dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
def stamp(days=0):return (now+dt.timedelta(days=days)).isoformat()
def add(table,data):
 rows.append('INSERT INTO "'+table+'" ('+','.join('"'+k+'"' for k in data)+') VALUES ('+','.join(val(v) for v in data.values())+') ON CONFLICT DO NOTHING;');manifest.setdefault(table,[]).append(data.get('id',data))
cred=out/'credentials.json'
if cred.exists():credentials=json.loads(cred.read_text());password=credentials['password']
else:password='CMdemo!'+secrets.token_urlsafe(14);credentials={'password':password,'accounts':[]}
credentials['accounts']=[]
salt=secrets.token_bytes(16);key=hashlib.scrypt(password.encode(),salt=salt,n=131072,r=8,p=1,dklen=64,maxmem=160*1024*1024)
password_hash='scrypt$131072$8$1$'+salt.hex()+'$'+key.hex()
def user(key,name,role):
 id=uid('user:'+key);email=f'demo.{key}@example.com'
 add('User',dict(id=id,email=email,passwordHash=password_hash,role=role,status='ACTIVE',emailVerified=stamp(),createdAt=stamp(-7),updatedAt=stamp()))
 credentials['accounts'].append(dict(email=email,name=name,role=role));return id
skills={s['normalizedName']:s['id'] for s in cat['skills']};categories={s['name']:s['id'] for s in cat['categories']}
def skill(name):
 norm=name.lower()
 if norm not in skills:
  skills[norm]=uid('skill:'+norm);add('Skill',dict(id=skills[norm],name=name,normalizedName=norm))
 return skills[norm]
def category(name):
 if name not in categories:
  categories[name]=uid('category:'+name);add('CareerCategory',dict(id=categories[name],name=name,description='Danh mục nghề nghiệp phục vụ khám phá cơ hội thực tập và việc làm đầu sự nghiệp.'))
 return categories[name]
# company, track, category, required skills, optional skills, responsibilities, project
tracks=[
('Sông Hàn Digital','Backend Developer','Software Development',['Node.js','TypeScript','NestJS','PostgreSQL','REST API'],['Redis','Docker'],'Xây dựng REST API, kiểm tra dữ liệu đầu vào, thiết kế truy vấn và viết kiểm thử cho dịch vụ tuyển dụng.','API quản lý lịch hẹn với phân quyền, PostgreSQL và Redis'),
('Lotus Interface','Frontend Developer','Software Development',['React','TypeScript','JavaScript','Tailwind CSS'],['Git','REST API'],'Phát triển giao diện responsive, tích hợp API, kiểm tra khả năng truy cập và tối ưu trải nghiệm trên thiết bị di động.','Dashboard tuyển dụng responsive bằng React và TypeScript'),
('Mây Việt AI','AI Application Engineer','Artificial Intelligence & Data',['Python','FastAPI','REST API','PostgreSQL'],['Docker','Git'],'Tích hợp mô hình ngôn ngữ qua API, chuẩn hóa dữ liệu đầu ra và đánh giá chất lượng bằng bộ mẫu có nhãn.','Trợ lý phân loại tài liệu với FastAPI và bộ kiểm thử đánh giá'),
('Delta Insight','Data Analyst','Artificial Intelligence & Data',['SQL','Python','Excel','Power BI'],['PostgreSQL','Git'],'Làm sạch dữ liệu, xây dựng dashboard chỉ số và giải thích kết quả phân tích cho nhóm sản phẩm.','Dashboard phân tích bán hàng trên dữ liệu công khai'),
('CloudNest Solutions','Cloud / DevOps Engineer','Cloud & DevOps',['Docker','Linux','Git','CI/CD'],['Kubernetes','Python'],'Đóng gói dịch vụ, thiết lập pipeline kiểm thử, quản lý cấu hình và theo dõi log môi trường thử nghiệm.','Pipeline CI cho ứng dụng container với health check và rollback'),
('Quality Harbor','QA Engineer','Quality Assurance',['Testing','SQL','Postman','REST API'],['Playwright','Git'],'Thiết kế test case, kiểm thử API, ghi nhận lỗi có bước tái hiện và xây dựng kiểm thử hồi quy tự động.','Bộ kiểm thử API và E2E cho website thương mại điện tử'),
('Bamboo Mobile','Mobile Developer','Software Development',['Flutter','Dart','REST API','Git'],['Testing','Firebase'],'Xây dựng màn hình Flutter, xử lý trạng thái, tích hợp API và kiểm thử trên thiết bị Android.','Ứng dụng theo dõi học tập với Flutter và lưu trạng thái offline'),
('ShieldPath Labs','Security Analyst','Cybersecurity',['Linux','Networking','Python','OWASP'],['Docker','Git'],'Kiểm tra cấu hình bảo mật trong môi trường được cấp phép, phân tích log và đề xuất biện pháp khắc phục.','Báo cáo rà soát OWASP trên ứng dụng lab có phạm vi cho phép'),
('Pixel River Studio','UI/UX Designer','Product & Design',['Figma','Wireframing','Prototyping','User Research'],['Accessibility','HTML/CSS'],'Phỏng vấn người dùng, dựng user flow, tạo prototype và bàn giao thiết kế có trạng thái đầy đủ cho lập trình viên.','Prototype ứng dụng tìm việc với user flow và kiểm thử sử dụng'),
('BridgeWorks Product','Business Analyst','Business Analysis',['Requirements Analysis','UML','SQL','Communication'],['Figma','Agile'],'Làm rõ yêu cầu, viết user story và tiêu chí chấp nhận, mô hình hóa quy trình và hỗ trợ kiểm thử nghiệm thu.','Đặc tả hệ thống đặt lịch với use case, BPMN và acceptance criteria'),
('Circuit Mekong','Embedded Software Engineer','Embedded & IoT',['C/C++','Embedded Systems','Git','Networking'],['Python','Linux'],'Lập trình thiết bị cảm biến trong phòng lab, xử lý giao tiếp dữ liệu và viết tài liệu kiểm thử phần cứng.','Thiết bị giám sát nhiệt độ với firmware và dashboard dữ liệu'),
('GreenStack Commerce','Full-stack Developer','Software Development',['React','Node.js','TypeScript','PostgreSQL'],['Docker','Redis'],'Phát triển chức năng từ giao diện đến API, thiết kế schema, kiểm thử phân quyền và phối hợp review mã nguồn.','Website quản lý kho có React, API và PostgreSQL'),
]
cities=['Đà Nẵng','TP. Hồ Chí Minh','Hà Nội','Cần Thơ'];companies=[];jobs=[]
for i,(name,track,categ,req,opt,duty,project) in enumerate(tracks):
 city=cities[i%4];cid=uid(f'company:{i}');verified=True
 add('Company',dict(id=cid,name=name,tagline=f'Nuôi dưỡng tài năng {track} qua dự án thực tế',description=f'{name} phát triển sản phẩm và giải pháp trong lĩnh vực {categ}. Đội ngũ làm việc theo sprint, chú trọng mentoring, chất lượng sản phẩm và cơ hội phát triển cho nhân sự trẻ.',website=f'https://company-{i+1:02}.example.com',location=city,address=f'Văn phòng tại {city}',industry=categ,companySize=['11-50','51-200','201-500'][i%3],foundedYear=2016+i%8,contactEmail=f'careers.company{i+1:02}@example.com',benefits=['Mentor hằng tuần','Lịch học linh hoạt','Đánh giá sau kỳ thực tập','Thiết bị làm việc trong thời gian tham gia'],techStack=req+opt,verificationStatus='VERIFIED' if verified else 'PENDING',verifiedAt=stamp() if verified else None,createdAt=stamp(-7),updatedAt=stamp()))
 employer=user(f'employer{i+1:02}',f'Nhà tuyển dụng {name}','EMPLOYER')
 add('EmployerProfile',dict(id=uid(f'employer:{i}'),userId=employer,fullName=f'Chuyên viên tuyển dụng {name}',position='Talent Acquisition',companyId=cid,createdAt=stamp(-7),updatedAt=stamp()));companies.append((cid,employer))
 for j in range(5):
  jid=uid(f'job:{i}:{j}');status='PUBLISHED' if verified and j<4 else (['PENDING_APPROVAL','DRAFT','CLOSED'][i%3] if verified else ('DRAFT' if j%2 else 'PENDING_APPROVAL'))
  level=['Thực tập sinh - chấp nhận chưa có kinh nghiệm làm việc','Fresher - 0 đến 1 năm','Junior - 1 đến 2 năm','Thực tập sinh năm cuối','Junior - 1 đến 2 năm'][j]
  title=f'{track} - '+['Intern','Fresher','Junior','Graduate Trainee','Junior / Product Team'][j]
  salary=['3 - 5 triệu đồng/tháng','8 - 12 triệu đồng/tháng','12 - 18 triệu đồng/tháng','4 - 6 triệu đồng/tháng','13 - 20 triệu đồng/tháng'][j]
  mode=['HYBRID','ONSITE','REMOTE'][j%3]
  requirements=f'Kiến thức nền tảng: {", ".join(req)}. '+('Sinh viên năm 3, năm 4 hoặc mới tốt nghiệp; có ít nhất một đồ án cá nhân/nhóm có thể trình bày. Cam kết tối thiểu 24 giờ/tuần trong 3 tháng.' if j in (0,3) else 'Có dự án hoặc kinh nghiệm tương đương cấp độ vị trí; trình bày được quyết định kỹ thuật và cách kiểm thử. Làm việc toàn thời gian 40 giờ/tuần.')+f' Ưu tiên {", ".join(opt)}. Giao tiếp rõ ràng, chủ động tiếp nhận phản hồi; đọc hiểu tài liệu chuyên môn bằng tiếng Anh.'
  desc=f'Về đội ngũ\nTham gia nhóm {categ} tại {name}, làm việc cùng mentor và nhóm sản phẩm theo sprint 2 tuần.\n\nTrách nhiệm chính\n{duty}\nTham gia planning và review hằng tuần; ghi tài liệu và báo cáo tiến độ rõ ràng.\n\nMục tiêu trong 3 tháng\nHoàn thành một tính năng hoặc hạng mục có tiêu chí nghiệm thu, kiểm thử và tài liệu bàn giao.\n\nQuy trình tuyển dụng\nSàng lọc hồ sơ, trao đổi chuyên môn 45 phút và phản hồi trong 5 ngày làm việc. Không thu phí ứng viên.\n\nĐịa điểm và lịch làm việc\n{city}; hình thức {mode}. Thứ Hai đến thứ Sáu; trao đổi lịch linh hoạt với sinh viên.'
  add('Job',dict(id=jid,companyId=cid,categoryId=category(categ),title=title,description=desc,requirements=requirements,benefits=f'{salary} (gross hoặc trợ cấp thực tập, theo loại hợp đồng); mentor 1:1; đánh giá định kỳ; hỗ trợ thiết bị; nghỉ phép và bảo hiểm theo hợp đồng áp dụng.',employmentType='Internship' if j in (0,3) else 'Full-time',salary=salary,experienceLevel=level,location=city,workMode=mode,status=status,publishedAt=stamp(-6) if status in ('PUBLISHED','CLOSED') else None,createdAt=stamp(-7),updatedAt=stamp()))
  for k,s in enumerate(req+opt):add('JobSkill',dict(jobId=jid,skillId=skill(s),required=k<len(req),weight=1 if k<len(req) else .5))
  jobs.append(dict(id=jid,companyId=cid,employer=employer,status=status,track=i,title=title))
# Real, text-extractable, single-page CVs; do not fabricate AI responses or match scores.
pdfmetrics.registerFont(TTFont('DemoSans','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('DemoBold','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
styles=getSampleStyleSheet();styles.add(ParagraphStyle(name='CVBody',fontName='DemoSans',fontSize=10,leading=15,spaceAfter=8,textColor=HexColor('#1e293b')));styles.add(ParagraphStyle(name='CVTitle',fontName='DemoBold',fontSize=22,leading=27,spaceAfter=10,textColor=HexColor('#047857')));styles.add(ParagraphStyle(name='CVHeading',fontName='DemoBold',fontSize=11,leading=16,spaceBefore=12,spaceAfter=6,textColor=HexColor('#047857')))
pdfs=out/'cvs';pdfs.mkdir(exist_ok=True)
names=['Trần Minh Anh','Lê Hoàng Nam','Phạm Thu Hà','Võ Quốc Bảo','Đặng Ngọc Linh','Bùi Gia Huy','Đỗ Khánh Vy','Hồ Anh Tuấn','Nguyễn Thảo My','Trương Đức Duy','Phan Hải Yến','Lý Minh Khang','Ngô Thanh Trúc','Dương Nhật Minh','Mai Phương Anh','Cao Đức Phúc','Đinh Bảo Ngọc','Tạ Quang Huy','Lương Mai Chi','Huỳnh Tiến Đạt','Vũ Hà Phương','Trịnh Anh Khoa','Đoàn Ngọc Hân','Lâm Thành Long']
for i,name in enumerate(names):
 ti=i%12;company,track,categ,req,opt,duty,project=tracks[ti];u=user(f'student{i+1:02}',name,'STUDENT');sid=uid(f'student:{i}');city=cities[ti%4];known=req+opt[:i%3]
 edu=[dict(institution='Đại học Công nghệ và Thiết kế',qualification='Cử nhân',fieldOfStudy=categ,startDate='2023-09-01',endDate='2027-06-30',description='Chương trình cử nhân định hướng ứng dụng và thực hành dự án.')]
 projects=[dict(name=project,description=f'Dự án học tập. {duty} Công nghệ: {", ".join(known)}.')]
 goal=f'Tìm vị trí {track} Intern/Fresher, được mentor về {req[0]} và phát triển sản phẩm có kiểm thử.'
 add('StudentProfile',dict(id=sid,userId=u,fullName=name,headline=f'{track} Intern | '+ ' / '.join(req[:2]),biography=f'Sinh viên định hướng {track}, đã thực hành {", ".join(known)} qua dự án học tập; mong muốn làm việc tại {city}.',careerGoal=goal,location=city,education=edu,experience=[],projects=projects,graduationYear=2027,createdAt=stamp(-7),updatedAt=stamp()))
 for s in known:add('StudentSkill',dict(studentId=sid,skillId=skill(s),level=2+i%2,source='SELF_REPORTED'))
 cv=uid(f'cv:{i}');storage=uid(f'cv-storage:{i}');file=pdfs/storage
 story=[]
 def para(s,style='CVBody'):story.append(Paragraph(escape(s),styles[style]))
 para(name,'CVTitle');para(f'{track} Intern / Fresher');para(f'demo.student{i+1:02}@example.com | {city} | Tốt nghiệp dự kiến: 2027')
 for title,body in [('MỤC TIÊU NGHỀ NGHIỆP',goal),('KỸ NĂNG CHUYÊN MÔN',', '.join(known)),('DỰ ÁN TIÊU BIỂU',project+'. '+duty+' Công nghệ: '+', '.join(known)+'. Vai trò: thực hiện chức năng chính, kiểm thử và viết tài liệu trong dự án học tập.'),('HỌC VẤN','Đại học Công nghệ và Thiết kế | Cử nhân '+categ+' | 09/2023 - 06/2027'),('CÁCH LÀM VIỆC','Làm việc nhóm theo sprint, trình bày tiến độ và tiếp nhận phản hồi. Tiếng Anh: đọc hiểu tài liệu chuyên môn.')]:
  para(title,'CVHeading');para(body)
 # Synthetic origin is recorded in the dataset manifest and import audit.
 SimpleDocTemplate(str(file),pagesize=(595,842),rightMargin=48,leftMargin=48,topMargin=45,bottomMargin=45).build(story,canvasmaker=partial(canvas.Canvas,invariant=1))
 os.chmod(file,0o600)
 add('Cv',dict(id=cv,studentId=sid,originalName=f'CV_{i+1:02}.pdf',storageKey=storage,mimeType='application/pdf',sizeBytes=file.stat().st_size,createdAt=stamp(-5)))
 own=[x for x in jobs if x['track']==ti and x['status']=='PUBLISHED']
 alternatives=[x for x in jobs if x['status']=='PUBLISHED' and x['track']==(ti+1)%10]
 selected=(own[:2] if own else alternatives[:2]);selected=selected+([dict(id=cat['techcorp']['job'],employer=cat['techcorp']['employer'],title='Backend Developer Intern')] if cat.get('techcorp') and ti in (0,2,11) else own[3:4])
 for k,job in enumerate(selected):
  app=uid(f'application:{i}:{k}');status=['SUBMITTED','REVIEWING','SHORTLISTED','INTERVIEW','ACCEPTED','REJECTED'][((i//2)+k)%6]
  chain=['SUBMITTED']+(['REVIEWING'] if status!='SUBMITTED' else [])+(['SHORTLISTED'] if status in ('SHORTLISTED','INTERVIEW','ACCEPTED') else [])+(['INTERVIEW'] if status in ('INTERVIEW','ACCEPTED') else [])+([status] if status in ('ACCEPTED','REJECTED') else [])
  add('Application',dict(id=app,studentId=sid,jobId=job['id'],cvId=cv,status=status,coverLetter=f'Tôi là {name}, quan tâm vị trí {job["title"]}. Tôi có dự án {project.lower()} và mong muốn trao đổi thêm về yêu cầu vị trí.',submittedAt=stamp(-4),updatedAt=stamp()))
  for h,state in enumerate(chain):add('ApplicationStatusHistory',dict(id=uid(f'history:{i}:{k}:{h}'),applicationId=app,fromStatus=chain[h-1] if h else None,toStatus=state,changedById=u if h==0 else job['employer'],reason='Trạng thái được chuẩn bị trong bộ dữ liệu mô phỏng, không phải quyết định tuyển dụng thực tế.',createdAt=(now-dt.timedelta(days=4)+dt.timedelta(hours=h*12)).isoformat()))
  if status in ('INTERVIEW','ACCEPTED'):
   add('Interview',dict(id=uid(f'interview:{i}:{k}'),applicationId=app,scheduledAt=(now+dt.timedelta(days=1+(i%3),hours=k)).isoformat() if status=='INTERVIEW' else (now-dt.timedelta(days=2,hours=12)).isoformat(),durationMin=45,status='ACCEPTED' if status=='INTERVIEW' else 'COMPLETED',location='Phòng phỏng vấn tại văn phòng',notes='Nội dung phỏng vấn: dự án, kiến thức nền tảng và câu hỏi tình huống.',createdAt=stamp(-3),updatedAt=stamp()))
  add('Notification',dict(id=uid(f'notify:{i}:{k}'),userId=job['employer'],eventKey=f'demo-20261201-app-{i}-{k}',type='NEW_APPLICATION',title='Hồ sơ ứng tuyển mới',body=f'{name} ứng tuyển {job["title"]}.',data=dict(applicationId=app,jobId=job['id']),createdAt=stamp()))
 for job in alternatives[:2]:add('SavedJob',dict(studentId=sid,jobId=job['id'],createdAt=stamp()))
 add('Notification',dict(id=uid(f'student-notify:{i}'),userId=u,eventKey=f'demo-20261201-student-{i}',type='JOB_RECOMMENDATION',title='Khám phá cơ hội phù hợp',body=f'Tìm việc theo định hướng {track}; mở trang Việc làm phù hợp AI để tính điểm từ kỹ năng hiện tại.',data={},createdAt=stamp()))
for i in range(4):
 target=jobs[i*5+4]
 add('Report',dict(id=uid(f'report:{i}'),reporterId=uid(f'user:student{i+1:02}'),targetType='JOB',targetId=target['id'],reason='Đề nghị kiểm tra lại độ rõ ràng của mô tả công việc và thời gian làm việc.',status='OPEN',createdAt=stamp()))
add('AuditLog',dict(id=uid('import-audit'),action='DEMO_DATA_IMPORTED',entity='DemoDataset',entityId='demo-20261201',metadata={'synthetic':True,'purpose':'Customer demonstration','dataset':'demo-20261201'},createdAt=stamp()))
(out/'seed.sql').write_text('BEGIN;\nSET LOCAL lock_timeout = \'5s\';\nSET LOCAL statement_timeout = \'60s\';\n'+'\n'.join(rows)+'\nCOMMIT;\n')
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2));cred.write_text(json.dumps(credentials,ensure_ascii=False,indent=2))
for f in [cred,out/'seed.sql']:os.chmod(f,0o600)
print(json.dumps({k:len(v) for k,v in manifest.items()},indent=2))
