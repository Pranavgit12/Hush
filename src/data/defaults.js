export const defaults = {
      theme: "dark",
      feedFilter: "all",
      settings: { publicProfile: false, privatePreview: true, online: false },
      profile: { alias: "Nebula Finch", bio: "" },
      reminders: [],
      reports: [],
      rooms: [
        { id: "room-1", title: "Placement prep: no-filter advice", topic: "Careers", listeners: 42, speakers: 5, desc: "Seniors share interview mistakes, offer decisions and practical preparation tips.", live: true },
        { id: "room-2", title: "Is college life overrated?", topic: "Campus life", listeners: 31, speakers: 4, desc: "Honest expectations versus what college actually feels like.", live: true },
        { id: "room-3", title: "Student founders after dark", topic: "Startups", listeners: 18, speakers: 3, desc: "Early ideas, failed launches and finding collaborators without pitch-deck theatre.", live: true }
      ],
      communities: [
        { id: "smru", name: "SMRU Unfiltered", code: "SM", accent: "#6557ff", desc: "The conversations everyone has after class but rarely posts publicly.", members: "12.4K", online: 624, joined: false, badge: "Campus verified" },
        { id: "tech", name: "Tech Circle", code: "TC", accent: "#21bac3", desc: "Code reviews, project feedback, hackathons and beginner-friendly questions.", members: "8.1K", online: 312, joined: false, badge: "Open interest" },
        { id: "advice", name: "Real Advice", code: "RA", accent: "#ee5b8d", desc: "Relationships, friendships and situations that are difficult to discuss publicly.", members: "6.7K", online: 284, joined: false, badge: "Moderated" },
        { id: "placement", name: "Placement Prep", code: "PP", accent: "#ec8b2f", desc: "Company experiences, interview advice, salary discussions and honest outcomes.", members: "9.8K", online: 501, joined: true, badge: "Student only" },
        { id: "founders", name: "Student Founders", code: "SF", accent: "#19a96b", desc: "Validate ideas, meet co-founders and learn from projects that did not work.", members: "4.2K", online: 118, joined: false, badge: "Open interest" },
        { id: "gaming", name: "Gaming Guild", code: "GG", accent: "#8f5ad8", desc: "Squads, campus tournaments, game recommendations and late-night sessions.", members: "5.6K", online: 237, joined: false, badge: "Open interest" }
      ],
      feed: [
        {
          id: "post-1", type: "post", alias: "Quiet Sunflower", initials: "QS", audience: "SMRU Hyderabad", topic: "Campus life", time: "12 min ago",
          title: "Does anyone else feel completely lost in final year?",
          body: "Everyone around me seems to have placements, plans and five-year goals. I am still trying to work out what I am actually good at. It feels isolating even when campus is crowded.",
          tags: ["finalyear", "careers", "realtalk"], likes: 186, liked: false, saved: false,
          replies: [{ alias: "Blue Comet", text: "You are not late. A lot of people are just better at looking sorted in public." }]
        },
        {
          id: "post-2", type: "question", alias: "Blue Comet", initials: "BC", audience: "Placement Prep", topic: "Placements", time: "28 min ago",
          title: "Can I get a decent internship with no previous experience?",
          body: "I know basic JavaScript and have built two small projects, but my CV looks empty compared with everyone else.",
          tags: ["internships", "coding"], likes: 92, liked: false, saved: false,
          replies: [{ alias: "Orbit Fox", text: "Yes. Turn your two projects into short case studies. Show the problem, decisions and result." }]
        },
        {
          id: "post-3", type: "poll", alias: "Orbit Fox", initials: "OF", audience: "SMRU Hyderabad", topic: "Campus Pulse", time: "1 hr ago",
          title: "What is the biggest campus problem right now?",
          body: "", tags: ["pulse"], likes: 44, liked: false, saved: false, voted: null,
          options: [
            { text: "Placement transparency", votes: 128 },
            { text: "Hostel facilities", votes: 87 },
            { text: "Club politics", votes: 64 },
            { text: "Event quality", votes: 39 }
          ],
          replies: []
        }
      ],
      questions: [
        {
          id: "q-1", topic: "Placements", title: "How do I explain a one-year gap without sharing private health information?",
          body: "I took time away from college and do not want to disclose details in an interview. What is a professional but honest way to answer?",
          answers: [{ alias: "Silver Kite", text: "Say you had a personal circumstance that has been resolved, then shift to what you built or learned during/after that time." }],
          views: 284, saved: false, time: "18 min ago"
        },
        {
          id: "q-2", topic: "Academics", title: "Is it too late to change my major after second year?",
          body: "I realised my current path is not right, but I am worried about losing time and disappointing my family.",
          answers: [], views: 193, saved: false, time: "46 min ago"
        },
        {
          id: "q-3", topic: "Relationships", title: "How do you set boundaries with friends you also live with?",
          body: "I care about my roommates, but being around the same group all day is exhausting.",
          answers: [{ alias: "River Owl", text: "Make it practical, not personal. Set fixed quiet hours or solo time instead of saying you need space from them." }],
          views: 491, saved: false, time: "1 hr ago"
        }
      ],
      pulse: [
        {
          id: "pulse-1", title: "Would you attend more college events if they ended before 8 PM?", topic: "Campus life", audience: "Campus only", voted: null,
          options: [{ text: "Yes, definitely", votes: 218 }, { text: "Maybe, depending on the event", votes: 93 }, { text: "No difference", votes: 41 }]
        },
        {
          id: "pulse-2", title: "What would improve your college experience most this semester?", topic: "Campus life", audience: "Campus only", voted: null,
          options: [{ text: "Better academic support", votes: 162 }, { text: "More student events", votes: 131 }, { text: "Clearer placement information", votes: 116 }, { text: "Improved campus facilities", votes: 78 }]
        }
      ],
      notifications: [
        { text: "Someone answered your anonymous internship question.", time: "4 min ago" },
        { text: "Placement prep Room is live now.", time: "16 min ago" },
        { text: "Your poll crossed 300 private votes.", time: "1 hr ago" }
      ],
      messages: [
        { alias: "Verified Moderator", text: "Your report receipt is available in Privacy Centre.", time: "9 min ago" },
        { alias: "Placement Prep", text: "A new anonymous discussion is trending.", time: "34 min ago" }
      ]
    };
