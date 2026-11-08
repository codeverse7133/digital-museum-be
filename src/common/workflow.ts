export type ArtifactStatus = 'draft' | 'pending' | 'published' | 'archived';
export type ArtifactAction = 'submit' | 'approve' | 'request-changes' | 'publish';

export function transitionArtifactStatus(status: ArtifactStatus, action: ArtifactAction, note?: string) {
    if (action === 'submit' && status !== 'draft') throw new Error('Only draft artifacts can be submitted');
    if (action === 'approve' && status !== 'pending') throw new Error('Only pending artifacts can be approved');
    if (action === 'request-changes' && status !== 'pending') throw new Error('Only pending artifacts can be returned');
    if (action === 'publish' && status !== 'pending') throw new Error('Artifact must be pending before publish');
    if (action === 'request-changes' && !note?.trim()) throw new Error('A review note is required');
    if (action === 'submit') return { status: 'pending' as ArtifactStatus, reviewNote: null };
    if (action === 'request-changes') return { status: 'draft' as ArtifactStatus, reviewNote: note!.trim() };
    if (action === 'publish') return { status: 'published' as ArtifactStatus, reviewNote: null };
    return { status, reviewNote: null };
}

export function assertSingleNarrationTarget(artifactId?: string | null, sceneId?: string | null) {
    if (Boolean(artifactId) === Boolean(sceneId)) throw new Error('Narration must reference exactly one artifact or scene');
}

export function assertHotspotTarget(type: string, targetSceneId?: string | null, targetArtifactId?: string | null, infoText?: string | null) {
    const valid =
        (type === 'scene' && !!targetSceneId && !targetArtifactId && !infoText) ||
        (type === 'artifact' && !!targetArtifactId && !targetSceneId && !infoText) ||
        (type === 'info' && !!infoText?.trim() && !targetSceneId && !targetArtifactId);
    if (!valid) throw new Error('Hotspot target does not match hotspot type');
}
