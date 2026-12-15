import { defaults } from "./data/defaults.js";
import { clearState, loadState, persistState } from "./data/storage.js";
import { $, $$, escapeHTML, icon, initials } from "./lib/dom.js";
import { selectFeedItems } from "./domain/feed.js";

    let persistenceIssue = null;
    let persistenceAvailable = true;
    let state;
    try {
      state = loadState(defaults);
    } catch (error) {
      state = structuredClone(defaults);
      persistenceIssue = error;
      persistenceAvailable = false;
    }
    let qaOnlyUnanswered = false;
    let composeType = "post";
    let activeThreadId = null;
    let roomState = { hand: false, mic: false, approved: false };

    function saveState() {
      if (!persistenceAvailable) {
        showToast("Saving is paused because existing browser data could not be read. Use Reset in Privacy Centre to replace it.");
        return false;
      }
      try {
        persistState(state);
        return true;
      } catch (error) {
        showToast(error.message);
        return false;
      }
    }

    function routeTo(route) {
      $$(".view").forEach(v => v.classList.remove("active"));
      $(`#view-${route}`)?.classList.add("active");
      $$("[data-route]").forEach(b => b.classList.toggle("active", b.dataset.route === route));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function showToast(message) {
      const toast = document.createElement("div");
      toast.className = "toast";
      toast.innerHTML = `${icon("i-shield")}<span>${escapeHTML(message)}</span>`;
      $("#toastWrap").appendChild(toast);
      setTimeout(() => toast.remove(), 2800);
    }

    function openOverlay(id) {
      $(id).classList.add("open");
    }

    function closeOverlays() {
      $$(".overlay").forEach(o => o.classList.remove("open"));
    }

    function badgeFor(type) {
      if (type === "poll") return `<span class="badge anon">${icon("i-pulse")}Campus Pulse</span>`;
      if (type === "question") return `<span class="badge hot">${icon("i-help")}Q&amp;A</span>`;
      return `<span class="badge anon">${icon("i-lock")}Anonymous</span>`;
    }

    function renderPoll(item, collection) {
      const total = item.options.reduce((sum, o) => sum + o.votes, 0) || 1;
      return `
        <div class="poll-box">
          ${item.options.map((o, i) => {
            const pct = Math.round((o.votes / total) * 100);
            return `<button class="poll-option ${item.voted === i ? "voted" : ""}" style="--w:${pct}%" data-vote="${item.id}" data-collection="${collection}" data-option="${i}">
              <span>${escapeHTML(o.text)}</span><span>${pct}%</span>
            </button>`;
          }).join("")}
          <div class="poll-foot"><span>${total} private votes</span><span>Voter identities hidden</span></div>
        </div>`;
    }

    function renderFeed() {
      const items = selectFeedItems(state.feed, state.feedFilter, $("#globalSearch").value);

      $("#feedList").innerHTML = items.length ? items.map(item => `
        <article class="card post">
          <div class="post-top">
            <span class="avatar">${escapeHTML(item.initials || initials(item.alias))}</span>
            <div class="post-author">
              <strong>${escapeHTML(item.alias)}</strong>
              <div class="meta">${escapeHTML(item.time)} · ${escapeHTML(item.audience)}</div>
              <div class="badge-row">${badgeFor(item.type)}<span class="badge safe">${escapeHTML(item.topic)}</span></div>
            </div>
            <button class="icon-btn" data-report="${item.id}" aria-label="Report">${icon("i-flag")}</button>
          </div>
          <button class="post-title-btn" data-open-thread="${item.id}"><h2>${escapeHTML(item.title)}</h2></button>
          ${item.body ? `<p class="post-body">${escapeHTML(item.body)}</p>` : ""}
          ${item.options ? renderPoll(item, "feed") : ""}
          ${item.tags?.length ? `<div class="chips" style="margin-left:52px">${item.tags.map(t => `<span class="chip">#${escapeHTML(t)}</span>`).join("")}</div>` : ""}
          <div class="post-actions">
            <button class="action ${item.liked ? "liked" : ""}" data-like="${item.id}">${icon("i-heart")}<span>${item.likes}</span></button>
            <button class="action" data-open-thread="${item.id}">${icon("i-msg")}<span>${item.replies.length} replies</span></button>
            <button class="action" data-share="${item.id}">${icon("i-share")}<span>Share</span></button>
            <button class="action ${item.saved ? "active" : ""}" data-save="${item.id}">${icon("i-bookmark")}<span>${item.saved ? "Saved" : "Save"}</span></button>
          </div>
        </article>`).join("") : `<div class="empty">No matching anonymous posts yet.</div>`;
    }

    function renderCommunities() {
      $("#communityGrid").innerHTML = state.communities.map(c => `
        <article class="card community-card" style="--accent:${c.accent}">
          <span class="accent"></span>
          <span class="circle-icon">${escapeHTML(c.code)}</span>
          <h3>${escapeHTML(c.name)}</h3>
          <p>${escapeHTML(c.desc)}</p>
          <div class="stats-line"><span>${escapeHTML(c.members)} members</span><span>${c.online} online</span></div>
          <div class="card-foot"><span class="badge safe">${escapeHTML(c.badge)}</span><button class="btn secondary small" data-join-community="${c.id}">${c.joined ? "Joined" : "Join"}</button></div>
        </article>`).join("");
    }

    function renderRooms() {
      $("#roomCount").textContent = state.rooms.filter(r => r.live).length;
      $("#miniRooms").innerHTML = state.rooms.slice(0, 3).map(r => `
        <button class="mini-item" data-join-room="${r.id}" style="width:100%;text-align:left;background:transparent;color:inherit">
          <span class="rank">${icon("i-mic")}</span>
          <div><strong>${escapeHTML(r.title)}</strong><small>${r.listeners} listening</small></div>
          <span class="badge pink">Live</span>
        </button>`).join("");

      $("#roomsGrid").innerHTML = state.rooms.map(r => `
        <article class="card room-card">
          <span class="circle-icon">${icon("i-mic")}</span>
          <span class="badge pink">${escapeHTML(r.topic)} · Preview</span>
          <h3 style="margin-top:12px">${escapeHTML(r.title)}</h3>
          <p>${escapeHTML(r.desc)}</p>
          <div class="stats-line"><span>${r.listeners} listening</span><span>${r.speakers} speakers</span></div>
          <div class="card-foot"><span class="badge safe">Profile hidden</span><button class="btn secondary small" data-join-room="${r.id}">Listen</button></div>
        </article>`).join("");
    }

    function renderQA() {
      $("#qaList").innerHTML = state.questions.filter(q => !qaOnlyUnanswered || !q.answers.length).map(q => `
        <article class="card question-card">
          <div class="badge-row"><span class="badge hot">${escapeHTML(q.topic)}</span><span class="badge anon">Anonymous</span></div>
          <h2 style="margin-top:13px">${escapeHTML(q.title)}</h2>
          <p>${escapeHTML(q.body)}</p>
          <div class="stats-line"><span>${q.answers.length} answers</span><span>${q.views} views</span><span>${escapeHTML(q.time)}</span></div>
          <div class="card-foot" style="margin-top:15px">
            <button class="btn ghost small ${q.saved ? "active" : ""}" data-save-question="${q.id}">${icon("i-bookmark")}${q.saved ? "Saved" : "Save"}</button>
            <button class="btn secondary small" data-open-question="${q.id}">Answer anonymously</button>
          </div>
        </article>`).join("");
    }

    function renderPulse() {
      const totalVotes = state.pulse.reduce((sum, p) => sum + p.options.reduce((s, o) => s + o.votes, 0), 0);
      $("#metricVotes").textContent = totalVotes.toLocaleString("en-IN");
      $("#metricPolls").textContent = state.pulse.length;

      $("#pulseList").innerHTML = state.pulse.map(p => `
        <article class="card pulse-card">
          <div class="badge-row"><span class="badge anon">Trending poll</span><span class="badge safe">${escapeHTML(p.audience)}</span></div>
          <h2 style="margin-top:13px">${escapeHTML(p.title)}</h2>
          ${renderPoll(p, "pulse")}
          <div class="privacy-line" style="margin-top:14px">Only aggregate results are visible</div>
        </article>`).join("");
    }

    function renderAll() {
      document.body.dataset.theme = state.theme;
      renderFeed();
      renderCommunities();
      renderRooms();
      renderQA();
      renderPulse();
      $("#publicProfileToggle").checked = state.settings.publicProfile;
      $("#privatePreviewToggle").checked = state.settings.privatePreview;
      $("#onlineToggle").checked = state.settings.online;
      if ($("#profileAlias")) $("#profileAlias").textContent = state.profile.alias;
      if ($("#profileDisplayAlias")) $("#profileDisplayAlias").textContent = state.profile.alias;
      if ($("#profileInitials")) $("#profileInitials").textContent = initials(state.profile.alias);
      if ($(".alias-card .avatar")) $(".alias-card .avatar").textContent = initials(state.profile.alias);
      if ($("#profileBio")) $("#profileBio").textContent = state.profile.bio || "A little about you, if you want to share.";
      $$("[data-remind]").forEach(button => {
        const saved = state.reminders.includes(button.dataset.remind);
        button.textContent = saved ? "Saved" : "Save reminder";
        button.setAttribute("aria-pressed", String(saved));
      });
    }

    function openCompose(type = "post") {
      composeType = type;
      $$(".compose-tab").forEach(t => t.classList.toggle("active", t.dataset.composeType === type));
      const map = {
        post: ["Anonymous Feed post", `Posting as ${state.profile.alias}`, "What do you want to say?", "More detail", "Post anonymously"],
        question: ["Anonymous question", `Asking as ${state.profile.alias}`, "What do you want to ask?", "Question context", "Ask anonymously"],
        poll: ["Campus Pulse poll", "Creating a private poll", "Poll question", "Why are you asking? (optional)", "Create poll"],
        room: ["Anonymous Room", "Starting as room host alias", "Room title", "Room description", "Start Room"]
      };
      $("#composeTitle").textContent = map[type][0];
      $("#identityTitle").textContent = map[type][1];
      $("#headlineLabel").textContent = map[type][2];
      $("#bodyLabel").textContent = map[type][3];
      $("#composeSubmit").textContent = map[type][4];
      $("#pollField").classList.toggle("hidden", type !== "poll");
      if (!$("#composeOverlay").classList.contains("open")) $("#composeHeadline").value = "";
      if (!$("#composeOverlay").classList.contains("open")) $("#composeBody").value = "";
      if (!$("#composeOverlay").classList.contains("open")) $("#pollChoices").value = "";
      $("#composeError").textContent = "";
      openOverlay("#composeOverlay");
      setTimeout(() => $("#composeHeadline").focus(), 50);
    }

    function submitCompose(e) {
      e.preventDefault();
      const title = $("#composeHeadline").value.trim();
      const body = $("#composeBody").value.trim();
      const audience = $("#composeAudience").value;
      const topic = $("#composeTopic").value;
      const id = `${composeType}-${Date.now()}`;
      const error = $("#composeError");
      const previousState = structuredClone(state);
      let destination;

      if (!title) {
        error.textContent = "Add a headline first.";
        return;
      }

      if (composeType === "poll") {
        const choices = $("#pollChoices").value.split("\n").map(x => x.trim()).filter(Boolean);
        const unique = [...new Set(choices)];
        if (unique.length < 2) {
          error.textContent = "Add at least 2 different poll options.";
          return;
        }
        if (unique.length > 6) {
          error.textContent = "Keep the poll to 6 options or fewer.";
          return;
        }
        const poll = { id, title, topic, audience, voted: null, options: unique.map(x => ({ text: x.slice(0, 70), votes: 0 })) };
        state.pulse.unshift(poll);
        state.feed.unshift({ id, type: "poll", alias: state.profile.alias, initials: initials(state.profile.alias), audience, topic: "Campus Pulse", time: "now", title, body, tags: ["pulse"], likes: 0, liked: false, saved: false, voted: null, options: structuredClone(poll.options), replies: [], isMine: true });
        destination = "pulse";
      } else if (composeType === "question") {
        const q = { id, topic, title, body, answers: [], views: 1, saved: false, time: "now" };
        state.questions.unshift(q);
        state.feed.unshift({ id, type: "question", alias: state.profile.alias, initials: initials(state.profile.alias), audience, topic, time: "now", title, body, tags: [topic.toLowerCase().replace(/\s+/g, "")], likes: 0, liked: false, saved: false, replies: [], isMine: true });
        destination = "qa";
      } else if (composeType === "room") {
        state.rooms.unshift({ id, title, topic, listeners: 1, speakers: 1, desc: body || "A new Room started in this local prototype.", live: true });
        destination = "rooms";
      } else {
        state.feed.unshift({ id, type: "post", alias: state.profile.alias, initials: initials(state.profile.alias), audience, topic, time: "now", title, body, tags: [topic.toLowerCase().replace(/\s+/g, "")], likes: 0, liked: false, saved: false, replies: [], isMine: true });
        destination = "home";
      }

      if (!saveState()) {
        state = previousState;
        renderAll();
        if (persistenceIssue) showToast(persistenceIssue.message);
        return;
      }
      routeTo(destination);
      closeOverlays();
      renderAll();
      showToast(composeType === "poll" ? "Poll saved in this browser." : composeType === "room" ? "Room saved in this browser." : "Entry saved in this browser.");
    }

    function findFeed(id) {
      return state.feed.find(x => x.id === id);
    }

    async function sharePost(id) {
      const url = new URL(window.location.href);
      url.hash = `post=${encodeURIComponent(id)}`;
      try {
        await navigator.clipboard.writeText(url.href);
        showToast("Post link copied. It opens this local demo post.");
      } catch {
        showToast("Could not copy the post link. Clipboard access is unavailable in this browser.");
      }
    }

    function findPoll(id, collection) {
      if (collection === "pulse") return state.pulse.find(x => x.id === id);
      return state.feed.find(x => x.id === id);
    }

    function openThread(id) {
      const item = findFeed(id);
      if (!item) return;
      activeThreadId = id;
      $("#detailTitle").textContent = item.type === "question" ? "Anonymous Q&A thread" : "Anonymous conversation";
      $("#detailBody").innerHTML = `
        <div class="badge-row">${badgeFor(item.type)}<span class="badge safe">${escapeHTML(item.topic)}</span></div>
        <h2 class="detail-title" style="margin-top:13px">${escapeHTML(item.title)}</h2>
        ${item.body ? `<p class="detail-copy">${escapeHTML(item.body)}</p>` : ""}
        ${item.options ? renderPoll(item, "feed") : ""}
        <div class="reply-list">
          ${item.replies.length ? item.replies.map(r => `<div class="reply"><strong>${escapeHTML(r.alias)}</strong><p>${escapeHTML(r.text)}</p></div>`).join("") : `<div class="reply"><p>No replies yet. Be the first to respond anonymously.</p></div>`}
        </div>
        <div class="field"><label for="threadReply">Reply anonymously</label><textarea id="threadReply" placeholder="Write a respectful reply..."></textarea></div>
        <div class="modal-foot"><p class="notice">This reply is stored locally in the prototype; it is not published.</p><button class="btn primary" data-add-reply="${item.id}">${icon("i-send")}Reply</button></div>
      `;
      openOverlay("#detailOverlay");
    }

    function openQuestion(id) {
      const q = state.questions.find(x => x.id === id);
      if (!q) return;
      activeThreadId = null;
      $("#detailTitle").textContent = "Answer anonymously";
      $("#detailBody").innerHTML = `
        <div class="badge-row"><span class="badge hot">${escapeHTML(q.topic)}</span><span class="badge anon">Anonymous Q&amp;A</span></div>
        <h2 class="detail-title" style="margin-top:13px">${escapeHTML(q.title)}</h2>
        <p class="detail-copy">${escapeHTML(q.body)}</p>
        <div class="reply-list">
          ${q.answers.length ? q.answers.map(a => `<div class="reply"><strong>${escapeHTML(a.alias)}</strong><p>${escapeHTML(a.text)}</p></div>`).join("") : `<div class="reply"><p>No answers yet.</p></div>`}
        </div>
        <div class="field"><label for="answerText">Your anonymous answer</label><textarea id="answerText" placeholder="Share useful, respectful advice..."></textarea></div>
        <div class="modal-foot"><p class="notice">Your answer is stored locally in this prototype; it is not published.</p><button class="btn primary" data-submit-answer="${q.id}">${icon("i-send")}Submit answer</button></div>
      `;
      openOverlay("#detailOverlay");
    }

    function vote(id, collection, optionIndex) {
      const poll = findPoll(id, collection);
      const selectedOption = Number(optionIndex);
      if (!poll) return showToast("This poll is no longer available.");
      if (!Number.isInteger(selectedOption) || selectedOption < 0 || selectedOption >= poll.options.length) return showToast("That poll option is invalid.");
      if (poll.voted !== null) {
        showToast("You already voted in this poll.");
        return;
      }
      const previousState = structuredClone(state);
      poll.voted = selectedOption;
      poll.options[selectedOption].votes += 1;

      if (collection === "pulse") {
        const feedPoll = state.feed.find(x => x.id === id);
        if (feedPoll) {
          feedPoll.voted = selectedOption;
          feedPoll.options[selectedOption].votes += 1;
        }
      } else {
        const pulsePoll = state.pulse.find(x => x.id === id);
        if (pulsePoll) {
          pulsePoll.voted = selectedOption;
          pulsePoll.options[selectedOption].votes += 1;
        }
      }

      if (!saveState()) {
        state = previousState;
        renderAll();
        return;
      }
      renderAll();
      if ($("#detailOverlay").classList.contains("open") && activeThreadId) openThread(activeThreadId);
      showToast("Vote saved in this browser.");
    }

    function openRoom(id) {
      const room = state.rooms.find(r => r.id === id);
      if (!room) return;
      roomState = { hand: false, mic: false, approved: false };
      $("#roomStageTitle").dataset.roomId = id;
      $("#roomStageTitle").textContent = room.title;
      $("#roomStageDesc").textContent = `You joined as ${state.profile.alias}. This is a UI preview; no audio is transmitted.`;
      renderRoomStage();
      openOverlay("#roomOverlay");
    }

    function renderRoomStage() {
      const people = [
        ["NF", "You", roomState.mic], ["SK", "Silver Kite", true], ["BC", "Blue Comet", true], ["OF", "Orbit Fox", false], ["QS", "Quiet Sunflower", false],
        ["NR", "Neon River", true], ["MO", "Moon Owl", false], ["RF", "Raven Fox", false], ["PT", "Pixel Tiger", false], ["+32", "listeners", false]
      ];
      $("#roomStageBody").innerHTML = `
        <div class="participant-grid">
          ${people.map(p => `<div class="participant ${p[2] ? "speaking" : ""}"><span class="avatar">${p[0]}</span><strong>${p[1]}</strong><small>${p[2] ? "speaking" : "muted"}</small></div>`).join("")}
        </div>
      `;
      $("#roomControls").innerHTML = `
        <button class="stage-btn ${roomState.hand ? "active" : ""}" data-room-action="hand">${icon("i-hand")}${roomState.hand ? "Hand raised" : "Raise hand"}</button>
        <button class="stage-btn ${roomState.mic ? "active" : ""}" data-room-action="mic">${icon("i-mic")}${roomState.mic ? "Mic on" : "Mic off"}</button>
        <button class="stage-btn" data-room-action="report">${icon("i-flag")}Report</button>
        <button class="stage-btn danger" data-room-action="leave">${icon("i-phone")}Leave</button>
      `;
    }

    function openDrawer(kind) {
      const items = kind === "messages" ? state.messages : state.notifications;
      $("#drawerTitle").textContent = kind === "messages" ? "Messages" : "Notifications";
      $("#drawerBody").innerHTML = items.map(item => `
        <div class="drawer-item">
          <span class="avatar">${kind === "messages" ? initials(item.alias) : "HU"}</span>
          <div><p>${escapeHTML(kind === "messages" ? `${item.alias}: ${item.text}` : item.text)}</p><time>${escapeHTML(item.time)}</time></div>
        </div>`).join("");
      $("#drawer").classList.add("open");
      $("#drawerBackdrop").classList.add("open");
    }

    function closeDrawer() {
      $("#drawer").classList.remove("open");
      $("#drawerBackdrop").classList.remove("open");
    }

    function openProfilePanel(kind) {
      let title = "Privacy centre";
      let body = "";
      if (kind === "saved") {
        title = "Saved conversations";
        const saved = [...state.feed.filter(x => x.saved), ...state.questions.filter(x => x.saved)];
        body = saved.length ? saved.map(x => `<div class="reply"><strong>${escapeHTML(x.title)}</strong><p>${escapeHTML(x.topic || x.audience || "Saved item")}</p></div>`).join("") : `<div class="empty">No saved conversations yet.</div>`;
      }
      if (kind === "contributions") {
        title = "Your local contributions";
        const mine = state.feed.filter(x => x.isMine);
        body = mine.length ? mine.map(x => `<div class="reply"><strong>${escapeHTML(x.title)}</strong><p>${escapeHTML(x.type)} · Stored in this browser only</p></div>`).join("") : `<div class="empty">You have not created anything in this browser yet.</div>`;
      }
      if (kind === "reports") {
        title = "Report receipts";
        body = state.reports.length ? state.reports.map(r => `<div class="reply"><strong>${escapeHTML(r.item)}</strong><p>${escapeHTML(r.time)} · Stored locally; not sent to moderators.</p></div>`).join("") : `<div class="empty">No reports yet.</div>`;
      }
      if (kind === "reset") {
        title = "Reset prototype";
        body = `<p>This removes local demo posts, votes, answers, joined communities and settings from this browser.</p><button class="btn danger" id="confirmReset">Reset local data</button>`;
      }
      if (kind === "edit") {
        title = "Edit local profile";
        body = `<form id="profileForm">
          <div class="field"><label for="profileAliasInput">Display alias</label><input id="profileAliasInput" name="alias" maxlength="32" required value="${escapeHTML(state.profile.alias)}" autocomplete="nickname"></div>
          <div class="field"><label for="profileBioInput">Short bio <span class="hint">(optional, 160 characters)</span></label><textarea id="profileBioInput" name="bio" maxlength="160">${escapeHTML(state.profile.bio)}</textarea></div>
          <p class="notice">These details stay in this browser and are not published or verified.</p>
          <p class="error" id="profileError" role="alert"></p>
          <div class="modal-foot"><button class="btn ghost" type="button" data-close>Cancel</button><button class="btn primary" type="submit">Save profile</button></div>
        </form>`;
      }
      $("#detailTitle").textContent = title;
      $("#detailBody").innerHTML = body;
      openOverlay("#detailOverlay");
    }

    document.addEventListener("click", e => {
      const route = e.target.closest("[data-route]")?.dataset.route;
      if (route) {
        e.preventDefault();
        routeTo(route);
        return;
      }

      const openType = e.target.closest("[data-open-compose]")?.dataset.openCompose;
      if (openType) {
        openCompose(openType);
        return;
      }

      const composeTab = e.target.closest("[data-compose-type]")?.dataset.composeType;
      if (composeTab) {
        openCompose(composeTab);
        return;
      }

      if (e.target.closest("[data-close]")) {
        closeOverlays();
        return;
      }

      if (e.target.closest("[data-close-drawer]") || e.target.id === "drawerBackdrop") {
        closeDrawer();
        return;
      }

      const like = e.target.closest("[data-like]")?.dataset.like;
      if (like) {
        const item = findFeed(like);
        const previousLiked = item.liked;
        const previousLikes = item.likes;
        item.liked = !item.liked;
        item.likes += item.liked ? 1 : -1;
        if (!saveState()) {
          item.liked = previousLiked;
          item.likes = previousLikes;
          return;
        }
        renderFeed();
        return;
      }

      const save = e.target.closest("[data-save]")?.dataset.save;
      if (save) {
        const item = findFeed(save);
        item.saved = !item.saved;
        if (!saveState()) {
          item.saved = !item.saved;
          return;
        }
        renderFeed();
        showToast(item.saved ? "Saved in this browser." : "Removed from this browser's saved items.");
        return;
      }

      const openThreadId = e.target.closest("[data-open-thread]")?.dataset.openThread;
      if (openThreadId) {
        openThread(openThreadId);
        return;
      }

      const addReply = e.target.closest("[data-add-reply]")?.dataset.addReply;
      if (addReply) {
        const text = $("#threadReply").value.trim();
        if (!text) return showToast("Write a reply first.");
        findFeed(addReply).replies.push({ alias: state.profile.alias, text });
        if (!saveState()) return;
        renderAll();
        openThread(addReply);
        showToast("Reply saved in this browser.");
        return;
      }

      const report = e.target.closest("[data-report]")?.dataset.report;
      if (report) {
        const item = findFeed(report);
        state.reports.push({ item: item.title, time: new Date().toLocaleString() });
        if (saveState()) showToast("Report receipt saved locally; it was not sent to moderators.");
        return;
      }

      const share = e.target.closest("[data-share]")?.dataset.share;
      if (share) {
        sharePost(share);
        return;
      }

      const voteBtn = e.target.closest("[data-vote]");
      if (voteBtn) {
        vote(voteBtn.dataset.vote, voteBtn.dataset.collection, voteBtn.dataset.option);
        return;
      }

      const community = e.target.closest("[data-join-community]")?.dataset.joinCommunity;
      if (community) {
        const c = state.communities.find(x => x.id === community);
        c.joined = !c.joined;
        if (!saveState()) {
          c.joined = !c.joined;
          return;
        }
        renderCommunities();
        showToast(c.joined ? `Joined ${c.name}.` : `Left ${c.name}.`);
        return;
      }

      const roomId = e.target.closest("[data-join-room]")?.dataset.joinRoom;
      if (roomId) {
        openRoom(roomId);
        return;
      }

      const roomAction = e.target.closest("[data-room-action]")?.dataset.roomAction;
      if (roomAction) {
        const room = state.rooms.find(x => x.id === $("#roomStageTitle").dataset.roomId);
        if (!room) return;
        if (roomAction === "leave") { clearTimeout(roomState.timer); closeOverlays(); }
        if (roomAction === "hand") {
          roomState.hand = !roomState.hand;
        roomState.approved = false;
        roomState.mic = false;
        clearTimeout(roomState.timer);
        const current = roomState;
        if (roomState.hand) current.timer = setTimeout(() => {
          if (!$("#roomOverlay").classList.contains("open") || current !== roomState) return;
          current.approved = true;
          $("#roomStageDesc").textContent = "Host approved your request. You can turn your mic on.";
          showToast("Host approved your request to speak.");
        }, 2200);
          $("#roomStageDesc").textContent = roomState.hand ? "Hand raised. Host approval is required before speaking." : "You are listening anonymously with mic off.";
          renderRoomStage();
        }
        if (roomAction === "mic") {
          if (!roomState.approved && !roomState.mic) {
          showToast("Raise your hand and wait for host approval first.");
          return;
        }
        roomState.mic = !roomState.mic;
          $("#roomStageDesc").textContent = roomState.mic ? "Mic enabled in this UI preview; no audio is transmitted." : "Mic preview turned off.";
          renderRoomStage();
        }
        if (roomAction === "report") {
          state.reports.push({ item: `Room: ${room?.title || "Room"}`, time: new Date().toLocaleString() });
          if (saveState()) showToast("Room report receipt saved locally; it was not sent to moderators.");
        }
        return;
      }

      const openQuestionId = e.target.closest("[data-open-question]")?.dataset.openQuestion;
      if (openQuestionId) {
        openQuestion(openQuestionId);
        return;
      }

      const submitAnswer = e.target.closest("[data-submit-answer]")?.dataset.submitAnswer;
      if (submitAnswer) {
        const text = $("#answerText").value.trim();
        if (!text) return showToast("Write an answer first.");
        const q = state.questions.find(x => x.id === submitAnswer);
        q.answers.push({ alias: state.profile.alias, text });
        if (!saveState()) return;
        renderAll();
        openQuestion(submitAnswer);
        showToast("Answer saved in this browser.");
        return;
      }

      const saveQ = e.target.closest("[data-save-question]")?.dataset.saveQuestion;
      if (saveQ) {
        const q = state.questions.find(x => x.id === saveQ);
        q.saved = !q.saved;
        if (!saveState()) {
          q.saved = !q.saved;
          return;
        }
        renderQA();
        showToast(q.saved ? "Question saved in this browser." : "Question removed from saved items.");
        return;
      }

      if (e.target.closest("[data-filter-unanswered]")) {
        qaOnlyUnanswered = !qaOnlyUnanswered;
        renderQA();
        showToast(qaOnlyUnanswered ? "Showing unanswered questions." : "Showing all questions.");
        return;
      }

      if (e.target.closest("[data-remind]")) {
        const button = e.target.closest("[data-remind]");
        const id = button.dataset.remind;
        const saved = state.reminders.includes(id);
        state.reminders = saved ? state.reminders.filter(value => value !== id) : [...state.reminders, id];
        if (saveState()) {
          renderAll();
          showToast(saved ? "Local reminder removed." : "Reminder marker saved in this browser; no notification will be sent.");
        } else {
          state.reminders = saved ? [...state.reminders, id] : state.reminders.filter(value => value !== id);
        }
        return;
      }

      const panel = e.target.closest("[data-profile-panel]")?.dataset.profilePanel;
      if (panel) {
        activeThreadId = null;
        openProfilePanel(panel);
        return;
      }

      if (e.target.id === "confirmReset") {
        try {
          clearState();
          persistenceAvailable = true;
          persistenceIssue = null;
        } catch (error) {
          showToast(error.message);
          return;
        }
        state = structuredClone(defaults);
        closeOverlays();
        renderAll();
        routeTo("home");
        showToast("Local prototype data reset.");
      }
    });

    $("#composeForm").addEventListener("submit", submitCompose);

    $("#globalSearch").addEventListener("input", renderFeed);

    $("#feedTabs").addEventListener("click", e => {
      const filter = e.target.closest("[data-feed-filter]")?.dataset.feedFilter;
      if (!filter) return;
      state.feedFilter = filter;
      $$("#feedTabs .tab").forEach(t => t.classList.toggle("active", t.dataset.feedFilter === filter));
      renderFeed();
    });

    $("#exploreSearch").addEventListener("input", e => {
      const q = e.target.value.toLowerCase().trim();
      $$("#exploreGrid article").forEach(card => {
        card.style.display = card.dataset.search.includes(q) || card.textContent.toLowerCase().includes(q) ? "" : "none";
      });
    });

    $("#themeBtn").addEventListener("click", () => {
      const previousTheme = state.theme;
      state.theme = state.theme === "dark" ? "light" : "dark";
      if (!saveState()) {
        state.theme = previousTheme;
        return;
      }
      renderAll();
      showToast(`${state.theme === "dark" ? "Dark" : "Light"} mode enabled.`);
    });

    $("#messageBtn").addEventListener("click", () => openDrawer("messages"));
    $("#notifyBtn").addEventListener("click", () => openDrawer("notifications"));
    $("#campusBtn").addEventListener("click", () => showToast("Only SMRU Hyderabad is included in this frontend preview."));

    $("#publicProfileToggle").addEventListener("change", e => {
      const previous = state.settings.publicProfile;
      state.settings.publicProfile = e.target.checked;
      if (!saveState()) {
        state.settings.publicProfile = previous;
        e.target.checked = previous;
        return;
      }
      showToast("Local profile preview preference saved.");
    });

    $("#privatePreviewToggle").addEventListener("change", e => {
      const previous = state.settings.privatePreview;
      state.settings.privatePreview = e.target.checked;
      if (!saveState()) {
        state.settings.privatePreview = previous;
        e.target.checked = previous;
        return;
      }
      showToast("Local notification preference saved.");
    });

    $("#onlineToggle").addEventListener("change", e => {
      const previous = state.settings.online;
      state.settings.online = e.target.checked;
      if (!saveState()) {
        state.settings.online = previous;
        e.target.checked = previous;
        return;
      }
      showToast("Local online-status preview preference saved.");
    });

    $("#previewPrivacyBtn").addEventListener("click", () => {
      activeThreadId = null;
      $("#detailTitle").textContent = "What this prototype stores";
      $("#detailBody").innerHTML = `
        <div class="empty">
          Nothing is published or sent to other students. Your alias, entries, preferences and sample interactions are stored in this browser's local storage. This is not a secure account or an anonymity service; avoid entering sensitive personal information.
        </div>
      `;
      openOverlay("#detailOverlay");
    });

    $("#editProfileBtn").addEventListener("click", () => openProfilePanel("edit"));

    $("#detailBody").addEventListener("submit", e => {
      if (e.target.id !== "profileForm") return;
      e.preventDefault();
      const alias = $("#profileAliasInput").value.trim();
      const bio = $("#profileBioInput").value.trim();
      if (!alias) {
        $("#profileError").textContent = "Add a display alias.";
        return;
      }
      const previousAlias = state.profile.alias;
      const previousProfile = state.profile;
      const previousFeed = structuredClone(state.feed);
      state.profile = { alias, bio };
      state.feed.forEach(item => {
        if (item.isMine || item.alias === previousAlias) {
          item.isMine = true;
          item.alias = alias;
          item.initials = initials(alias);
        }
      });
      if (!saveState()) {
        state.profile = previousProfile;
        state.feed = previousFeed;
        return;
      }
      renderAll();
      if (persistenceIssue) showToast(persistenceIssue.message);
      const sharedPostId = new URLSearchParams(window.location.hash.slice(1)).get("post");
      if (sharedPostId) openThread(sharedPostId);
      closeOverlays();
      showToast("Local profile saved.");
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        closeOverlays();
        closeDrawer();
      }
    });

    renderAll();
    if (persistenceIssue) showToast(persistenceIssue.message);
