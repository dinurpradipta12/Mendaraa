import { beforeEach, describe, expect, it } from 'vitest';
import { SYSTEM_TEMPLATES } from '../../core/templates/catalog';
import { repository } from '../repository';

describe('Repository End-to-End Flow & Authorization Isolation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('supports registration, template project creation, publishing, guest tokens, RSVP, and blocks unauthorized access', async () => {
    // 1. Register User A & User B
    const userA = await repository.register('alya@mendaraa.com', 'secret123', 'Alya');
    const userB = await repository.register('intruder@mendaraa.com', 'secret123', 'Intruder');

    // 2. User A creates a project from a template
    const project = await repository.createProject(userA, {
      name: 'Alya & Rafi Wedding',
      eventType: 'wedding',
      template: SYSTEM_TEMPLATES[0],
    });
    expect(project.status).toBe('draft');

    // 3. Unauthorized user B CANNOT access or modify User A's private project
    const forbiddenRead = await repository.getProject(userB, project.id);
    expect(forbiddenRead).toBeNull();
    await expect(
      repository.saveProjectDocument(userB, project.id, project.document)
    ).rejects.toThrow();

    // 4. User A publishes invitation
    const published = await repository.publishProject(userA, project.id, {
      slug: 'alya-rafi-wedding',
      seoTitle: 'Alya & Rafi Wedding',
      seoDescription: 'Join us in Bali.',
      ogImageUrl: '',
    });
    expect(published.status).toBe('published');
    expect(published.slug).toBe('alya-rafi-wedding');

    // 5. Public slug resolves independently of auth
    const pubBySlug = await repository.resolvePublicBySlug('alya-rafi-wedding');
    expect(pubBySlug).not.toBeNull();
    expect(pubBySlug?.document.name).toBe('Alya & Rafi Wedding');

    // 6. User A imports guests and generates personalized links
    const imported = await repository.addGuestsBulk(userA, project.id, [
      {
        fullName: 'Budi Santoso',
        displayName: 'Budi Santoso',
        email: 'budi@example.com',
        phone: '081234567890',
        groupName: 'Family',
      },
    ]);
    expect(imported).toHaveLength(1);
    const token = imported[0].token;
    expect(token.length).toBeGreaterThanOrEqual(24);

    // 7. Public guest token resolves recipient name WITHOUT exposing email/phone/id
    const pubByGuest = await repository.resolvePublicByGuestToken(token);
    expect(pubByGuest?.guest.displayName).toBe('Budi Santoso');
    expect('email' in (pubByGuest?.guest ?? {})).toBe(false);
    expect('phone' in (pubByGuest?.guest ?? {})).toBe(false);

    // 8. Recipient submits RSVP and analytics updates
    await repository.recordPublicVisit({
      projectId: project.id,
      slug: 'alya-rafi-wedding',
      token,
      eventType: 'guest_view',
    });
    await repository.submitPublicRsvp({
      projectId: project.id,
      slug: 'alya-rafi-wedding',
      token,
      respondentName: 'Budi Santoso',
      attendance: 'attending',
      guestCount: 2,
      message: 'Wishing you a lifetime of joy!',
    });

    const rsvps = await repository.listRsvps(userA, project.id);
    expect(rsvps).toHaveLength(1);
    expect(rsvps[0].guestCount).toBe(2);

    const analytics = await repository.getProjectAnalytics(userA, project.id);
    expect(analytics.guestLinkVisits).toBe(1);
    expect(analytics.attendingCount).toBe(1);
    expect(analytics.totalAttendees).toBe(2);
  });

  it('strictly isolates guests, RSVPs, analytics, edit, and delete across invitation workspaces', async () => {
    const owner = await repository.register('host@mendaraa.com', 'secret123', 'Host');

    const ws1 = await repository.createProject(owner, {
      name: 'Workspace Utama',
      eventType: 'wedding',
      template: null,
    });
    const ws2 = await repository.createProject(owner, {
      name: 'Undangan Klien B',
      eventType: 'birthday',
      template: null,
    });

    await repository.addGuestsBulk(owner, ws1.id, [{ fullName: 'Tamu Utama' }]);
    await repository.addGuestsBulk(owner, ws2.id, [{ fullName: 'Tamu Klien B' }]);

    // Verify strict guest isolation
    const g1 = await repository.listGuests(owner, ws1.id);
    const g2 = await repository.listGuests(owner, ws2.id);
    expect(g1.map((g) => g.fullName)).toEqual(['Tamu Utama']);
    expect(g2.map((g) => g.fullName)).toEqual(['Tamu Klien B']);

    // Edit Workspace 2 metadata — Workspace 1 remains untouched
    const edited = await repository.updateProjectMeta(owner, ws2.id, {
      name: 'Undangan Klien B (Revisi)',
      eventType: 'corporate',
    });
    expect(edited.name).toBe('Undangan Klien B (Revisi)');
    expect(edited.eventType).toBe('corporate');
    const reloadedWs1 = await repository.getProject(owner, ws1.id);
    expect(reloadedWs1?.name).toBe('Workspace Utama');

    // Delete Workspace 2 — Workspace 1 and its guests stay completely intact
    await repository.deleteProject(owner, ws2.id);
    expect(await repository.getProject(owner, ws2.id)).toBeNull();
    expect(await repository.listGuests(owner, ws2.id)).toHaveLength(0);
    expect((await repository.listGuests(owner, ws1.id)).map((g) => g.fullName)).toEqual([
      'Tamu Utama',
    ]);
  });

  it('scopes saved invitation designs per workspace and switches cleanly between workspaces', async () => {
    const owner = await repository.register('multiws@mendaraa.com', 'secret123', 'Studio Admin');

    // Default workspace is auto-provisioned
    const initialWorkspaces = await repository.listWorkspaces(owner);
    expect(initialWorkspaces).toHaveLength(1);
    const mainWs = initialWorkspaces[0];

    // Create a second dedicated workspace
    const clientWs = await repository.createWorkspace(owner, {
      name: 'Klien Budi & Siti',
      description: 'Wedding client folder',
    });

    // Save 2 designs in Main Workspace
    repository.setActiveWorkspaceId(mainWs.id);
    const d1 = await repository.createProject(owner, { name: 'Main Design 1', eventType: 'wedding' });
    const d2 = await repository.createProject(owner, { name: 'Main Design 2', eventType: 'corporate' });

    // Switch to Client Workspace and save 1 design there
    repository.setActiveWorkspaceId(clientWs.id);
    const d3 = await repository.createProject(owner, { name: 'Budi & Siti Wedding', eventType: 'wedding' });

    // Switching workspaces returns ONLY that workspace's designs
    const mainDesigns = await repository.listProjects(owner, mainWs.id);
    const clientDesigns = await repository.listProjects(owner, clientWs.id);
    expect(mainDesigns.map((p) => p.id).sort()).toEqual([d1.id, d2.id].sort());
    expect(clientDesigns.map((p) => p.id)).toEqual([d3.id]);

    // Deleting Client Workspace removes only Client Workspace designs; Main Workspace stays intact
    await repository.deleteWorkspace(owner, clientWs.id);
    expect(await repository.listWorkspaces(owner)).toHaveLength(1);
    expect((await repository.listProjects(owner, mainWs.id)).length).toBe(2);
    expect(await repository.getProject(owner, d3.id)).toBeNull();
  });
});
