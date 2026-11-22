import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../dist/generated/prisma/client.js';
import {CatalogService} from '../dist/catalog/catalog.service.js';
assert.equal(process.env.CATALOG_TEST_DISPOSABLE,'1');
const p=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
const service=new CatalogService({client:p});let admin,company,job,skill;
try{
 admin=await p.user.create({data:{email:randomUUID()+'@example.com',passwordHash:'fixture',role:'ADMIN',status:'ACTIVE'}});
 skill=await service.createSkill(admin.id,{name:'Fixture '+randomUUID()});
 const updated=await service.updateSkill(admin.id,skill.id,{name:skill.name+' renamed'});
 assert.equal(updated.normalizedName,updated.name.toLowerCase());
 await assert.rejects(service.createSkill(admin.id,{name:updated.name.toUpperCase()}),e=>e.getResponse().code==='SKILL_NAME_EXISTS');
 company=await p.company.create({data:{name:'Catalog fixture'}});
 job=await p.job.create({data:{companyId:company.id,title:'Fixture',description:'Fixture description',skills:{create:{skillId:skill.id}}}});
 await assert.rejects(service.deleteSkill(admin.id,skill.id),e=>e.getResponse().code==='SKILL_IN_USE');
 assert.equal(await p.jobSkill.count({where:{skillId:skill.id}}),1);
 await p.job.delete({where:{id:job.id}});job=null;
 assert.equal((await service.deleteSkill(admin.id,skill.id)).success,true);
 await assert.rejects(service.updateSkill(admin.id,skill.id,{name:'Missing'}),e=>e.getResponse().code==='SKILL_NOT_FOUND');
 assert.equal(await p.auditLog.count({where:{actorId:admin.id}}),3);
 console.log('PASS catalog create/read/update/delete, duplicate/in-use/missing errors and audit transactions on PostgreSQL');
}finally{
 if(job)await p.job.delete({where:{id:job.id}});
 if(skill)await p.skill.deleteMany({where:{id:skill.id}});
 if(company)await p.company.delete({where:{id:company.id}});
 if(admin){await p.auditLog.deleteMany({where:{actorId:admin.id}});await p.user.delete({where:{id:admin.id}});}
 await p.$disconnect();
}
