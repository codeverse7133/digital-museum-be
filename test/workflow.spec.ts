import { assertHotspotTarget, assertSingleNarrationTarget, transitionArtifactStatus } from '../src/common/workflow';

describe('artifact workflow', () => {
  it('moves draft to pending when submitted', () => {
    expect(transitionArtifactStatus('draft', 'submit')).toEqual({status:'pending',reviewNote:null});
  });
  it('requires a reviewer note when requesting changes', () => {
    expect(() => transitionArtifactStatus('pending','request-changes',' ')).toThrow('A review note is required');
    expect(transitionArtifactStatus('pending','request-changes','Add provenance source')).toEqual({status:'draft',reviewNote:'Add provenance source'});
  });
  it('does not allow publishing a draft directly', () => {
    expect(() => transitionArtifactStatus('draft','publish')).toThrow('Artifact must be pending before publish');
  });
  it('publishes only an approved pending artifact', () => {
    expect(transitionArtifactStatus('pending','publish')).toEqual({status:'published',reviewNote:null});
  });
});

describe('narration and hotspot invariants', () => {
  it('requires exactly one narration parent', () => {
    expect(() => assertSingleNarrationTarget()).toThrow();
    expect(() => assertSingleNarrationTarget('artifact-id','scene-id')).toThrow();
    expect(() => assertSingleNarrationTarget('artifact-id',null)).not.toThrow();
  });
  it('requires a target appropriate to hotspot type', () => {
    expect(() => assertHotspotTarget('scene','scene-id')).not.toThrow();
    expect(() => assertHotspotTarget('artifact',null,'artifact-id')).not.toThrow();
    expect(() => assertHotspotTarget('info',null,null,'Read more')).not.toThrow();
    expect(() => assertHotspotTarget('scene',null,'artifact-id')).toThrow();
  });
});
