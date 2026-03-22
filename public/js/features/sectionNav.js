(function attachLanShareSectionNav(global) {
  function createLanShareSectionNav() {
    const mainButtons = [...document.querySelectorAll('.section-nav-btn')];
    const subButtons = [...document.querySelectorAll('.section-subnav-btn')];
    const ownerToolsDetails = document.querySelector('#ownerToolsDetails');
    const stickyNav = document.querySelector('.sticky-workspace-nav');
    const workspaceSidebar = document.querySelector('.workspace-sidebar');
    const mobileLayoutQuery = global.matchMedia
      ? global.matchMedia('(max-width: 840px)')
      : null;
    let pendingMainTargetId = null;
    let pendingSubTargetId = null;
    let clearPendingIdleTimer = null;
    let pendingReleaseTimer = null;
    let pendingNoScrollTimer = null;
    let currentMobileTargetId = null;

    function isAvailable(element) {
      return Boolean(element) && !element.hidden;
    }

    function isVisible(element) {
      if (!isAvailable(element)) {
        return false;
      }

      if (typeof element.getClientRects === 'function' && !element.getClientRects().length) {
        return false;
      }

      const style = global.getComputedStyle
        ? global.getComputedStyle(element)
        : null;
      return !(style && (style.display === 'none' || style.visibility === 'hidden'));
    }

    function isMobileLayout() {
      return Boolean(mobileLayoutQuery?.matches);
    }

    function getStickyScrollOffset() {
      if (!stickyNav || !isVisible(stickyNav)) {
        return 18;
      }

      const top = global.getComputedStyle
        ? (Number.parseFloat(global.getComputedStyle(stickyNav).top) || 0)
        : 0;
      return stickyNav.offsetHeight + top + 16;
    }

    function getMainTargetEntries() {
      return mainButtons
        .map((button) => {
          const target = document.getElementById(button.dataset.target || '');
          if (!target) {
            return null;
          }

          return {
            button,
            target,
          };
        })
        .filter(Boolean);
    }

    function getAvailableMainTargetEntries() {
      return getMainTargetEntries().filter(({ button, target }) => (
        isAvailable(target) && !button.hidden
      ));
    }

    function getPreferredMainTargetId(preferredTargetId = null) {
      const availableEntries = getAvailableMainTargetEntries();
      if (!availableEntries.length) {
        return null;
      }

      const activeButton = mainButtons.find((button) => (
        button.classList.contains('is-active') && !button.hidden && !button.disabled
      ));
      const candidateIds = [
        preferredTargetId,
        currentMobileTargetId,
        pendingMainTargetId,
        activeButton?.dataset.target,
      ].filter(Boolean);

      const matchedEntry = candidateIds
        .map((candidateId) => availableEntries.find(({ target }) => target.id === candidateId))
        .find(Boolean);

      return matchedEntry ? matchedEntry.target.id : availableEntries[0].target.id;
    }

    function applyMobileWorkspaceState(preferredTargetId = null) {
      const mainTargetEntries = getMainTargetEntries();

      if (!isMobileLayout()) {
        currentMobileTargetId = null;
        document.body.removeAttribute('data-mobile-workspace');
        mainTargetEntries.forEach(({ target }) => {
          target.classList.remove('mobile-section-hidden');
        });
        if (workspaceSidebar) {
          workspaceSidebar.classList.remove('mobile-section-hidden');
        }
        return;
      }

      const nextTargetId = getPreferredMainTargetId(preferredTargetId);
      if (!nextTargetId) {
        return;
      }

      currentMobileTargetId = nextTargetId;
      document.body.dataset.mobileWorkspace = nextTargetId;
      mainTargetEntries.forEach(({ target }) => {
        target.classList.toggle('mobile-section-hidden', target.id !== nextTargetId);
      });

      if (workspaceSidebar) {
        workspaceSidebar.classList.toggle('mobile-section-hidden', nextTargetId !== 'sendSection');
      }

      setActiveButton(mainButtons, nextTargetId);
    }

    function scrollToTarget(targetId) {
      const target = document.getElementById(targetId);
      if (!target || !isVisible(target)) {
        return;
      }

      if (target.tagName === 'DETAILS') {
        target.open = true;
      }

      global.requestAnimationFrame(() => {
        global.requestAnimationFrame(() => {
          const targetTop = global.scrollY + target.getBoundingClientRect().top;
          global.scrollTo({
            top: Math.max(targetTop - getStickyScrollOffset(), 0),
            behavior: 'smooth',
          });
        });
      });
    }

    function refreshButtonStates() {
      mainButtons.forEach((button) => {
        const target = document.getElementById(button.dataset.target || '');
        const targetAvailable = isAvailable(target);
        button.disabled = !targetAvailable;

        if (button.dataset.hideWhenUnavailable === 'true') {
          button.hidden = !targetAvailable;
        }
      });

      subButtons.forEach((button) => {
        const target = document.getElementById(button.dataset.target || '');
        button.disabled = !isAvailable(target);
      });

      applyMobileWorkspaceState();
    }

    function setActiveButton(buttons, targetId) {
      buttons.forEach((button) => {
        button.classList.toggle('is-active', button.dataset.target === targetId);
      });
    }

    function getStickyBottomOffset() {
      const stickyBottom = stickyNav && !stickyNav.hidden
        ? stickyNav.getBoundingClientRect().bottom
        : 0;
      return stickyBottom + 18;
    }

    function getActivationLine() {
      return global.scrollY + getStickyBottomOffset();
    }

    function getVisibleTargets(buttons) {
      return buttons
        .map((button) => {
          const target = document.getElementById(button.dataset.target || '');
          if (!target || !isVisible(target)) {
            return null;
          }

          return {
            button,
            target,
          };
        })
        .filter(Boolean);
    }

    function updateActiveButtons(buttons, pendingTargetId) {
      const visibleTargets = getVisibleTargets(buttons);
      if (!visibleTargets.length) {
        return;
      }

      if (pendingTargetId && visibleTargets.some(({ target }) => target.id === pendingTargetId)) {
        setActiveButton(buttons, pendingTargetId);
        return;
      }

      let activeTargetId = visibleTargets[0].target.id;
      const activationLine = getActivationLine();
      const tolerance = 48;

      visibleTargets.forEach(({ target }) => {
        const targetTop = global.scrollY + target.getBoundingClientRect().top;
        if (targetTop <= activationLine + tolerance) {
          activeTargetId = target.id;
        }
      });

      const viewportBottom = global.scrollY + global.innerHeight;
      const pageBottom = Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight,
      );
      if ((pageBottom - viewportBottom) <= 4) {
        activeTargetId = visibleTargets[visibleTargets.length - 1].target.id;
      }

      setActiveButton(buttons, activeTargetId);
    }

    let scheduled = false;
    function scheduleActiveStateRefresh() {
      if (scheduled) {
        return;
      }

      scheduled = true;
      global.requestAnimationFrame(() => {
        scheduled = false;
        if (isMobileLayout()) {
          applyMobileWorkspaceState(pendingMainTargetId);
        } else {
          updateActiveButtons(mainButtons, pendingMainTargetId);
        }
        updateActiveButtons(subButtons, pendingSubTargetId);
      });
    }

    function clearPendingTargets() {
      pendingMainTargetId = null;
      pendingSubTargetId = null;
      if (pendingNoScrollTimer) {
        global.clearTimeout(pendingNoScrollTimer);
        pendingNoScrollTimer = null;
      }
      if (pendingReleaseTimer) {
        global.clearTimeout(pendingReleaseTimer);
        pendingReleaseTimer = null;
      }
      if (clearPendingIdleTimer) {
        global.clearTimeout(clearPendingIdleTimer);
        clearPendingIdleTimer = null;
      }
    }

    function schedulePendingReleaseAfterIdle() {
      global.clearTimeout(clearPendingIdleTimer);
      clearPendingIdleTimer = global.setTimeout(() => {
        clearPendingTargets();
        clearPendingIdleTimer = null;
        scheduleActiveStateRefresh();
      }, 140);
    }

    function markPendingTarget(kind, targetId) {
      if (kind === 'main') {
        pendingMainTargetId = targetId;
      } else {
        pendingSubTargetId = targetId;
      }

      global.clearTimeout(pendingNoScrollTimer);
      pendingNoScrollTimer = global.setTimeout(() => {
        clearPendingTargets();
        scheduleActiveStateRefresh();
      }, 180);

      global.clearTimeout(pendingReleaseTimer);
      pendingReleaseTimer = global.setTimeout(() => {
        clearPendingTargets();
        scheduleActiveStateRefresh();
      }, 2500);
    }

    mainButtons.forEach((button) => {
      button.addEventListener('click', () => {
        if (isMobileLayout()) {
          currentMobileTargetId = button.dataset.target;
          applyMobileWorkspaceState(button.dataset.target);
        }
        setActiveButton(mainButtons, button.dataset.target);
        markPendingTarget('main', button.dataset.target);
        scrollToTarget(button.dataset.target);
      });
    });

    subButtons.forEach((button) => {
      button.addEventListener('click', () => {
        setActiveButton(subButtons, button.dataset.target);
        markPendingTarget('sub', button.dataset.target);
        if (button.dataset.target === 'ownerToolsDetails' && ownerToolsDetails) {
          ownerToolsDetails.open = true;
        }

        scrollToTarget(button.dataset.target);
      });
    });

    if (ownerToolsDetails) {
      ownerToolsDetails.addEventListener('toggle', () => {
        refreshButtonStates();
        scheduleActiveStateRefresh();
      });
    }

    refreshButtonStates();
    scheduleActiveStateRefresh();

    global.addEventListener('scroll', () => {
      if (pendingNoScrollTimer) {
        global.clearTimeout(pendingNoScrollTimer);
        pendingNoScrollTimer = null;
      }

      if (pendingMainTargetId || pendingSubTargetId) {
        schedulePendingReleaseAfterIdle();
      }

      scheduleActiveStateRefresh();
    }, { passive: true });
    global.addEventListener('resize', () => {
      if (isMobileLayout()) {
        currentMobileTargetId = getPreferredMainTargetId(currentMobileTargetId);
      }
      applyMobileWorkspaceState(currentMobileTargetId);
      scheduleActiveStateRefresh();
    });
    mobileLayoutQuery?.addEventListener?.('change', () => {
      currentMobileTargetId = getPreferredMainTargetId(currentMobileTargetId);
      applyMobileWorkspaceState(currentMobileTargetId);
      scheduleActiveStateRefresh();
    });

    return {
      refresh() {
        refreshButtonStates();
        scheduleActiveStateRefresh();
      },
    };
  }

  global.createLanShareSectionNav = createLanShareSectionNav;
}(window));
