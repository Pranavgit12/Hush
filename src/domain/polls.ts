export type PollOption = {
  id: string;
  label: string;
  position: number;
  votes: number;
  votedByMe: boolean;
};

export type PublicPoll = {
  postId: string;
  closesAt: string | null;
  allowMultiple: boolean;
  totalVotes: number;
  closed: boolean;
  options: PollOption[];
};

export type PollResultRow = {
  post_id: string;
  closes_at: string | null;
  allow_multiple: boolean;
  total_votes: number;
  option_id: string;
  label: string;
  position: number;
  vote_count: number;
  voted_by_me: boolean;
  is_closed: boolean;
};

export function groupPollRows(rows: PollResultRow[]): Map<string, PublicPoll> {
  const polls = new Map<string, PublicPoll>();
  for (const row of rows) {
    const poll = polls.get(row.post_id) ?? {
      postId: row.post_id,
      closesAt: row.closes_at,
      allowMultiple: row.allow_multiple,
      totalVotes: Number(row.total_votes),
      closed: row.is_closed,
      options: [],
    };
    poll.options.push({
      id: row.option_id,
      label: row.label,
      position: Number(row.position),
      votes: Number(row.vote_count),
      votedByMe: row.voted_by_me,
    });
    polls.set(row.post_id, poll);
  }
  return polls;
}
