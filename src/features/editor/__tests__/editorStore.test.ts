import { beforeEach, describe, expect, it } from 'vitest';
import { createBlankDocument, resolveFrame, SYSTEM_THEMES } from '../../../core/document/defaults';
import { useEditorStore } from '../editorStore';

describe('Visual Editor Store', () => {
  beforeEach(() => {
    const doc = createBlankDocument('proj_editor', 'Editor Test', 'wedding', SYSTEM_THEMES[0]);
    useEditorStore.getState().loadDocument(doc);
  });

  it('adds components, supports undo/redo, and independent responsive layouts', () => {
    const store = useEditorStore.getState();
    const textCmp = store.addComponent('text');
    expect(textCmp).not.toBeNull();
    expect(useEditorStore.getState().document!.pages[0].components).toHaveLength(1);

    // Move on desktop
    useEditorStore.getState().updateComponentFrame(textCmp!.id, { x: 100, y: 120 }, true);
    // Switch to mobile and set independent position/size
    useEditorStore.getState().setBreakpoint('mobile');
    useEditorStore.getState().updateComponentFrame(textCmp!.id, { x: 16, width: 358 }, true);

    const updated = useEditorStore.getState().document!.pages[0].components[0];
    expect(resolveFrame(updated.layout, 'desktop').x).toBe(100);
    expect(resolveFrame(updated.layout, 'mobile').x).toBe(16);
    expect(resolveFrame(updated.layout, 'mobile').width).toBe(358);

    // Undo restores previous mobile x without altering desktop x
    const beforeMobileEdit = resolveFrame(
      useEditorStore.getState().history[useEditorStore.getState().history.length - 1].pages[0]
        .components[0].layout,
      'mobile'
    );
    useEditorStore.getState().undo();
    const afterUndo = useEditorStore.getState().document!.pages[0].components[0];
    expect(resolveFrame(afterUndo.layout, 'mobile').x).toBe(beforeMobileEdit.x);
    expect(resolveFrame(afterUndo.layout, 'desktop').x).toBe(100);

    // Center-preserving proportional scaling keeps centered elements centered across tablet & mobile
    const canvasDims = useEditorStore.getState().document!.pages[0].canvas;
    const centeredDesktop = {
      desktop: {
        x: (canvasDims.desktop.width - 200) / 2,
        y: (canvasDims.desktop.height - 100) / 2,
        width: 200,
        height: 100,
        rotation: 0,
        visible: true,
      },
    };
    const tabletFrame = resolveFrame(centeredDesktop, 'tablet', canvasDims);
    const mobileFrame = resolveFrame(centeredDesktop, 'mobile', canvasDims);
    expect(Math.abs(tabletFrame.x + tabletFrame.width / 2 - canvasDims.tablet.width / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(mobileFrame.x + mobileFrame.width / 2 - canvasDims.mobile.width / 2)).toBeLessThanOrEqual(1);

    // Redo reapplies
    useEditorStore.getState().redo();
    const afterRedo = useEditorStore.getState().document!.pages[0].components[0];
    expect(resolveFrame(afterRedo.layout, 'mobile').x).toBe(16);
  });

  it('supports multi-select grouping, alignment, layers, and multi-page management', () => {
    const s = useEditorStore.getState();
    const a = s.addComponent('shape')!;
    const b = s.addComponent('shape')!;
    useEditorStore.getState().updateComponentFrame(a.id, { x: 50, y: 50 }, false);
    useEditorStore.getState().updateComponentFrame(b.id, { x: 250, y: 150 }, false);

    useEditorStore.getState().setSelectedIds([a.id, b.id]);
    useEditorStore.getState().alignSelected('left');
    useEditorStore.getState().groupSelected();

    const page = useEditorStore.getState().document!.pages[0];
    expect(page.groups).toHaveLength(1);
    expect(page.components[0].layout.desktop.x).toBe(50);
    expect(page.components[1].layout.desktop.x).toBe(50);
    expect(page.components[0].groupId).toBe(page.components[1].groupId);

    // Multi-page operations
    useEditorStore.getState().addPage('Reception');
    expect(useEditorStore.getState().document!.pages).toHaveLength(2);
    useEditorStore.getState().duplicatePage(page.id);
    expect(useEditorStore.getState().document!.pages).toHaveLength(3);
  });

  it('preserves component-level overrides when applying theme selectively', () => {
    const cmp = useEditorStore.getState().addComponent('text')!;
    useEditorStore.getState().updateComponent(cmp.id, (c) => ({
      ...c,
      style: { ...c.style, color: '#ff0099' },
    }));

    useEditorStore.getState().applyTheme(SYSTEM_THEMES[2], true);
    const after = useEditorStore.getState().document!.pages[0].components[0];
    expect(after.style.color).toBe('#ff0099');
    expect(useEditorStore.getState().document!.theme.id).toBe(SYSTEM_THEMES[2].id);
  });

  it('preserves internal relative positions when aligning a grouped set of elements', () => {
    const s = useEditorStore.getState();
    const d = s.addComponent('text')!;
    const a = s.addComponent('text')!;
    useEditorStore.getState().updateComponentFrame(d.id, { x: 100, y: 100, width: 80, height: 80 }, false);
    useEditorStore.getState().updateComponentFrame(a.id, { x: 160, y: 140, width: 80, height: 80 }, false);

    useEditorStore.getState().setSelectedIds([d.id, a.id]);
    useEditorStore.getState().groupSelected();
    useEditorStore.getState().alignSelected('center-h');

    const page = useEditorStore.getState().document!.pages[0];
    const dAfter = page.components.find((c) => c.id === d.id)!.layout.desktop;
    const aAfter = page.components.find((c) => c.id === a.id)!.layout.desktop;
    // Relative horizontal offset (60px) between D and A MUST remain intact
    expect(aAfter.x - dAfter.x).toBe(60);
    // Group bounding box (width 140) should now be centered on 1024px canvas -> x = (1024 - 140)/2 = 442
    expect(dAfter.x).toBe(442);
    expect(aAfter.x).toBe(502);
  });

  it('supports entering and exiting group isolation mode', () => {
    const s = useEditorStore.getState();
    const a = s.addComponent('text')!;
    const b = s.addComponent('text')!;
    useEditorStore.getState().setSelectedIds([a.id, b.id]);
    useEditorStore.getState().groupSelected();

    const groupId = useEditorStore.getState().document!.pages[0].groups[0].id;

    // Enter isolation focusing child A
    useEditorStore.getState().enterGroupIsolation(groupId, a.id);
    expect(useEditorStore.getState().isolatedGroupId).toBe(groupId);
    expect(useEditorStore.getState().selectedIds).toEqual([a.id]);

    // Exit isolation re-selecting the whole group
    useEditorStore.getState().exitGroupIsolation(true);
    expect(useEditorStore.getState().isolatedGroupId).toBeNull();
    expect(useEditorStore.getState().selectedIds).toEqual([a.id, b.id]);

    // Ungrouping while isolated clears isolation cleanly
    useEditorStore.getState().enterGroupIsolation(groupId, b.id);
    useEditorStore.getState().ungroupSelected();
    expect(useEditorStore.getState().isolatedGroupId).toBeNull();
  });

  it('keeps Mobile, Tablet, and Desktop layouts strictly independent once edited', () => {
    const cmp = useEditorStore.getState().addComponent('text')!;
    useEditorStore.getState().updateComponentFrame(cmp.id, { x: 200, y: 120, width: 400, height: 80 }, false);

    // Customize on Mobile
    useEditorStore.getState().setBreakpoint('mobile');
    useEditorStore.getState().updateComponentFrame(cmp.id, { x: 20, y: 300 }, true);
    const mobileBefore = useEditorStore.getState().document!.pages[0].components[0].layout.mobile!;
    expect(mobileBefore.x).toBe(20);
    expect(mobileBefore.y).toBe(300);
    expect(mobileBefore.width).toBeGreaterThan(0);
    expect(mobileBefore.height).toBeGreaterThan(0);

    // Customize on Tablet
    useEditorStore.getState().setBreakpoint('tablet');
    useEditorStore.getState().updateComponentFrame(cmp.id, { x: 80, y: 200, width: 500 }, true);

    // Now move & resize on Desktop — neither Mobile nor Tablet should be disturbed!
    useEditorStore.getState().setBreakpoint('desktop');
    useEditorStore.getState().updateComponentFrame(cmp.id, { x: 50, y: 50, width: 800, height: 140 }, true);

    const page = useEditorStore.getState().document!.pages[0];
    const finalCmp = page.components[0];
    expect(resolveFrame(finalCmp.layout, 'desktop', page.canvas)).toMatchObject({ x: 50, y: 50, width: 800, height: 140 });
    expect(resolveFrame(finalCmp.layout, 'tablet', page.canvas)).toMatchObject({ x: 80, y: 200, width: 500 });
    expect(resolveFrame(finalCmp.layout, 'mobile', page.canvas)).toMatchObject({
      x: 20,
      y: 300,
      width: mobileBefore.width,
      height: mobileBefore.height,
    });
  });

  it('isolates ornaments and layout edits across Desktop, Tablet, and Mobile views', () => {
    // 1. Adding an ornament on Desktop makes it visible ONLY on Desktop
    useEditorStore.getState().setBreakpoint('desktop');
    const desktopOrnament = useEditorStore.getState().addComponent('shape', { name: 'Desktop Frame' })!;
    expect(resolveFrame(desktopOrnament.layout, 'desktop').visible).toBe(true);
    expect(resolveFrame(desktopOrnament.layout, 'tablet').visible).toBe(false);
    expect(resolveFrame(desktopOrnament.layout, 'mobile').visible).toBe(false);

    // 2. Adding an ornament on Mobile makes it visible ONLY on Mobile
    useEditorStore.getState().setBreakpoint('mobile');
    const mobileOrnament = useEditorStore.getState().addComponent('shape', { name: 'Mobile Floral' })!;
    expect(resolveFrame(mobileOrnament.layout, 'mobile').visible).toBe(true);
    expect(resolveFrame(mobileOrnament.layout, 'desktop').visible).toBe(false);
    expect(resolveFrame(mobileOrnament.layout, 'tablet').visible).toBe(false);

    // 3. Shared element moved on Desktop MUST NOT move Mobile or Tablet
    useEditorStore.getState().setComponentBreakpointVisibility(desktopOrnament.id, 'mobile', true);
    useEditorStore.getState().setComponentBreakpointVisibility(desktopOrnament.id, 'tablet', true);
    const pageBefore = useEditorStore.getState().document!.pages[0];
    const sharedBefore = pageBefore.components.find((c) => c.id === desktopOrnament.id)!;
    const mobileBefore = resolveFrame(sharedBefore.layout, 'mobile', pageBefore.canvas);
    const tabletBefore = resolveFrame(sharedBefore.layout, 'tablet', pageBefore.canvas);

    useEditorStore.getState().setBreakpoint('desktop');
    useEditorStore.getState().updateComponentFrame(desktopOrnament.id, { x: 420, y: 260 }, true);

    const pageAfter = useEditorStore.getState().document!.pages[0];
    const sharedAfter = pageAfter.components.find((c) => c.id === desktopOrnament.id)!;
    expect(sharedAfter.layout.desktop.x).toBe(420);
    expect(resolveFrame(sharedAfter.layout, 'mobile', pageAfter.canvas)).toEqual(mobileBefore);
    expect(resolveFrame(sharedAfter.layout, 'tablet', pageAfter.canvas)).toEqual(tabletBefore);

    // 4. Deleting a shared element on Desktop hides it ONLY on Desktop and keeps Mobile/Tablet intact
    useEditorStore.getState().setSelectedIds([desktopOrnament.id]);
    useEditorStore.getState().deleteSelected();
    const afterDelete = useEditorStore
      .getState()
      .document!.pages[0].components.find((c) => c.id === desktopOrnament.id)!;
    expect(afterDelete).toBeDefined();
    expect(resolveFrame(afterDelete.layout, 'desktop').visible).toBe(false);
    expect(resolveFrame(afterDelete.layout, 'mobile').visible).toBe(true);
    expect(resolveFrame(afterDelete.layout, 'tablet').visible).toBe(true);
  });
});
