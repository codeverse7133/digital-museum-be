import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import * as request from 'supertest';
import { deflateSync } from 'zlib';


function crc32(data:Buffer) { let crc=0xffffffff; for(const byte of data){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);} return (crc^0xffffffff)>>>0; }
function pngChunk(type:string,data:Buffer) { const name=Buffer.from(type); const body=Buffer.concat([name,data]); const out=Buffer.alloc(12+data.length); out.writeUInt32BE(data.length,0); body.copy(out,4); out.writeUInt32BE(crc32(body),8+data.length); return out; }
function makePng(width:number,height:number) { const signature=Buffer.from('89504e470d0a1a0a','hex'); const ihdr=Buffer.alloc(13); ihdr.writeUInt32BE(width,0); ihdr.writeUInt32BE(height,4); ihdr[8]=8; ihdr[9]=2; const row=Buffer.alloc(1+width*3); const raw=Buffer.concat(Array.from({length:height},()=>row)); return Buffer.concat([signature,pngChunk('IHDR',ihdr),pngChunk('IDAT',deflateSync(raw)),pngChunk('IEND',Buffer.alloc(0))]); }

/**
 * Run against a disposable PostgreSQL database migrated and seeded with the
 * fixture contract documented in test/e2e/README.md. No production DB fallback.
 */
(enabled ? describe : describe.skip)('Tour management E2E (PostgreSQL)', () => {
  let app: INestApplication;
  const enabled = Boolean(process.env.E2E_MUSEUM_A_ID && process.env.E2E_MUSEUM_B_ID && process.env.E2E_EDITOR_A_EMAIL && process.env.E2E_EDITOR_A_PASSWORD);
  const museumA = process.env.E2E_MUSEUM_A_ID || '00000000-0000-4000-8000-000000000001';
  const museumB = process.env.E2E_MUSEUM_B_ID || '00000000-0000-4000-8000-000000000002';
  let cookie = '';
  let tourId = '';
  let sceneOne = '';
  let sceneTwo = '';
  let hotspotId = '';

  beforeAll(async () => {
    if (!enabled) return;
    if (!process.env.DATABASE_URL_TEST || process.env.DATABASE_URL_TEST === process.env.DATABASE_URL) throw new Error('E2E requires a separate DATABASE_URL_TEST; production/default DB is forbidden');
    process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({email:process.env.E2E_EDITOR_A_EMAIL,password:process.env.E2E_EDITOR_A_PASSWORD}).expect(201);
    cookie = (login.headers['set-cookie'] || []).map((v:string)=>v.split(';')[0]).join('; ');
  });
  afterAll(async () => { if (app) await app.close(); });

  it('creates multiple scenes, moves start scene, and creates a hotspot', async () => {
    if (!enabled) return;
    const created = await request(app.getHttpServer()).post(`/api/v1/museums/${museumA}/tours`).set('Cookie',cookie).send({title:'E2E tour',slug:`e2e-tour-${Date.now()}`}).expect(201);
    tourId=created.body.data.id;
    await request(app.getHttpServer()).post(`/api/v1/museums/${museumA}/media/upload`).set('Cookie',cookie).field('mediaType','panorama').attach('file',makePng(200,100),{filename:'test-panorama.png',contentType:'image/png'}).expect(201);
    await request(app.getHttpServer()).post(`/api/v1/museums/${museumA}/media/upload`).set('Cookie',cookie).field('mediaType','panorama').attach('file',makePng(100,100),{filename:'not-panorama.png',contentType:'image/png'}).expect(400);
    const first = await request(app.getHttpServer()).post(`/api/v1/museums/${museumA}/tours/${tourId}/scenes`).set('Cookie',cookie).send({title:'Scene 1',displayOrder:1,isStartScene:true}).expect(201);
    sceneOne=first.body.data.id;
    const second = await request(app.getHttpServer()).post(`/api/v1/museums/${museumA}/tours/${tourId}/scenes`).set('Cookie',cookie).send({title:'Scene 2',displayOrder:2,isStartScene:true}).expect(201);
    sceneTwo=second.body.data.id;
    const list=await request(app.getHttpServer()).get(`/api/v1/museums/${museumA}/tours/${tourId}/scenes`).set('Cookie',cookie).expect(200);
    expect(list.body.data.filter((s:any)=>s.isStartScene)).toHaveLength(1);
    expect(list.body.data.find((s:any)=>s.id===sceneTwo).isStartScene).toBe(true);
    const hotspot=await request(app.getHttpServer()).post(`/api/v1/museums/${museumA}/tours/${tourId}/scenes/${sceneOne}/hotspots`).set('Cookie',cookie).send({type:'scene',label:'Đi tới scene 2',yaw:0,pitch:0,targetSceneId:sceneTwo}).expect(201);
    hotspotId=hotspot.body.data.id;
    await request(app.getHttpServer()).patch(`/api/v1/museums/${museumA}/tours/${tourId}/scenes/${sceneOne}/hotspots/${hotspotId}`).set('Cookie',cookie).send({label:'Đi tiếp'}).expect(200);
    await request(app.getHttpServer()).delete(`/api/v1/museums/${museumA}/tours/${tourId}/scenes/${sceneOne}/hotspots/${hotspotId}`).set('Cookie',cookie).expect(200);
  });

  it('prevents Museum A from reading or mutating Museum B tour/scene/hotspot resources', async () => {
    if (!enabled || !process.env.E2E_MUSEUM_B_TOUR_ID || !process.env.E2E_MUSEUM_B_SCENE_ID || !process.env.E2E_MUSEUM_B_HOTSPOT_ID) return;
    const t=process.env.E2E_MUSEUM_B_TOUR_ID!, s=process.env.E2E_MUSEUM_B_SCENE_ID!, h=process.env.E2E_MUSEUM_B_HOTSPOT_ID!;
    await request(app.getHttpServer()).get(`/api/v1/museums/${museumA}/tours/${t}/scenes`).set('Cookie',cookie).expect(404);
    await request(app.getHttpServer()).patch(`/api/v1/museums/${museumA}/tours/${t}/scenes/${s}`).set('Cookie',cookie).send({title:'cross-tenant'}).expect(404);
    await request(app.getHttpServer()).delete(`/api/v1/museums/${museumA}/tours/${t}/scenes/${s}`).set('Cookie',cookie).expect(404);
    await request(app.getHttpServer()).patch(`/api/v1/museums/${museumA}/tours/${t}/scenes/${s}/hotspots/${h}`).set('Cookie',cookie).send({label:'cross-tenant'}).expect(404);
    await request(app.getHttpServer()).delete(`/api/v1/museums/${museumA}/tours/${t}/scenes/${s}/hotspots/${h}`).set('Cookie',cookie).expect(404);
  });
});
