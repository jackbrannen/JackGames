// The survey's fixed content, used verbatim from Jack's list. Both the
// Worker and the app import this file, so the two can't drift apart.

export const HOST_NAME = "Jack"

export const PARTICIPANTS = [
  "Jack", "Mallory", "Justin", "Tasha", "Megan", "Jonah", "Miles", "Sav", "Chris",
  "Taryn", "Kenneth", "Whitney", "Thomas", "Leah", "Jeff", "Lydia", "Robyn",
]

export const GIFTS = [
  { id: "leadership", name: "Leadership", definition: "Guiding God’s people to accomplish God’s work in God’s way." },
  { id: "administration", name: "Administration", definition: "Organizing human and material resources for the work of Christ through his church." },
  { id: "teaching", name: "Teaching", definition: "Exposition and application of the Scriptures for the growth of God’s church." },
  { id: "knowledge", name: "Knowledge", definition: "Understanding truth through the faithful study of God’s Word" },
  { id: "wisdom", name: "Wisdom", definition: "Applying knowledge and skill from observed experiences to help others to live their lives in alignment with God’s design." },
  { id: "prophecy", name: "Prophecy", definition: "Applying God’s Word clearly and faithfully to a particular situation." },
  { id: "discernment", name: "Discernment", definition: "Extraordinary ability to distinguish truth from error." },
  { id: "exhortation", name: "Exhortation", definition: "Encouraging others in extraordinary ways." },
  { id: "shepherding", name: "Shepherding", definition: "Overseeing God’s church by proclaiming God’s Word, praying for God’s guidance, and administrating the sacraments of baptism and communion." },
  { id: "faith", name: "Faith", definition: "Trusting God’s promises to an extraordinary degree when facing difficult circumstances." },
  { id: "evangelism", name: "Evangelism", definition: "Extraordinary ability to share the gospel with non-Christians." },
  { id: "missions", name: "Missions", definition: "Extraordinary ability to engage in cross-cultural evangelism, discipleship, and church planting." },
  { id: "service", name: "Service", definition: "Honoring others by joyfully accomplishing mundane but necessary tasks." },
  { id: "mercy", name: "Mercy", definition: "Practicing extraordinary kindness resulting in actions that meet the real needs of others." },
  { id: "giving", name: "Giving", definition: "Living a life of extraordinary generosity that supports God’s work through his church." },
  { id: "hospitality", name: "Hospitality", definition: "Helping fellow Christians experience the peace of Christ by welcoming them into activities at home and church." },
]

export const GIFT_BY_ID = Object.fromEntries(GIFTS.map(g => [g.id, g]))
