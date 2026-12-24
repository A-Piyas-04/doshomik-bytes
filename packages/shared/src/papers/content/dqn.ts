import type { LibraryPaper } from '../types';

export const dqn: LibraryPaper = {
  id: 'ade6fc61-92ef-4113-abff-91753bd2e27a',
  key: 'dqn',
  field: 'ml-fundamentals',
  title: 'Human-level control through deep reinforcement learning',
  authors:
    'Volodymyr Mnih, Koray Kavukcuoglu, David Silver, Andrei A. Rusu, Joel Veness, Marc G. Bellemare, Alex Graves, Martin Riedmiller, Andreas K. Fidjeland, Georg Ostrovski, Stig Petersen, Charles Beattie, Amir Sadik, Ioannis Antonoglou, Helen King, Dharshan Kumaran, Daan Wierstra, Shane Legg, Demis Hassabis',
  year: 2015,
  venue: 'Nature 2015',
  published_on: '2015-02-26',
  paper_url: 'https://doi.org/10.1038/nature14236',
  pdf_url: 'https://storage.googleapis.com/deepmind-media/dqn/DQNNaturePaper.pdf',
  code_url: null,
  arxiv_id: null,
  cards: {
    en: {
      key_idea: [
        'Learn to play video games from the screen pixels and the score alone, with a convolutional network that estimates how good each action is (Q-learning). Two tricks keep the learning stable: replaying random past experiences, and learning towards a target network that is updated only now and then.',
      ],
      problem: [
        'Reinforcement learning agents needed hand-crafted features of their environment. Learning straight from high-dimensional input such as images was unstable when a neural network estimated the action values.',
      ],
      research_gap: [
        'Q-learning with a non-linear function approximator was known to diverge: consecutive experiences are strongly correlated, and the targets move every time the network changes. Earlier successes relied on linear models or hand-built features.',
      ],
      questions: [
        'Can one agent, with one architecture and one set of hyperparameters, learn many different games from pixels?',
        'Can it play them at a level comparable to a professional human tester?',
      ],
      contributions: [
        'The deep Q-network (DQN): a convolutional network that maps the last few game frames to a value for every action.',
        'Experience replay: storing past transitions and training on random batches of them, which breaks their correlations.',
        'A separate target network, copied from the main one every 10,000 updates, which keeps the learning targets steady.',
        'One agent that learned 49 Atari 2600 games with the same network and settings.',
      ],
      method: [
        'Turn the last four game frames into an 84×84×4 greyscale input.',
        'Pass it through three convolutional and two fully connected layers that output a Q-value for each of up to 18 joystick actions.',
        'Choose actions ε-greedily, mostly taking the best one and sometimes a random one, and store every transition in a replay memory of one million.',
        'Train on random mini-batches from the memory, moving each Q-value towards the reward plus the target network\'s discounted value of the next state.',
        'Clip rewards and errors to the range −1 to 1 so the same settings work in every game.',
      ],
      data: [
        '49 Atari 2600 games in the Arcade Learning Environment, each played for 50 million frames (about 38 days of game time), with the screen and score as the only inputs.',
      ],
      findings: [
        'DQN beat the best earlier reinforcement learning methods on 43 of the 49 games, and reached more than 75% of a professional human tester\'s score on 29 of them, using the same network and settings throughout.',
      ],
      evaluation: [
        'Average game score over 30 episodes per game, normalised against a random player and a professional human tester, compared with the best linear learners.',
      ],
      limitations: [
        'DQN needed tens of millions of frames, far more than a person, and it failed on games that demand long-term planning or exploration, such as Montezuma\'s Revenge. It only handles discrete actions.',
      ],
      applications: [
        'The start of deep reinforcement learning, leading to AlphaGo and later game-playing agents.',
        'Experience replay and target networks are standard parts of many reinforcement learning methods.',
        'Learning control policies for robotics, recommendation and resource management from raw signals.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: null,
      sections: ['key_idea', 'method'],
      caption: { en: 'The convolutional network of the deep Q-network.' },
      explanation: {
        en: 'The input is four stacked game frames. Three convolutional layers find the moving objects on the screen, then a fully connected layer combines them, and the last layer outputs one value per joystick action. The agent picks the action with the highest value.',
      },
    },
    {
      label: 'Figure 2',
      page: null,
      sections: ['method', 'findings'],
      caption: { en: 'Training curves: average score and average predicted action value in Space Invaders and Seaquest.' },
      explanation: {
        en: 'The score per episode climbs noisily as training goes on, while the network\'s predicted action values rise smoothly. That smooth rise shows the learning stayed stable, which earlier attempts with neural networks did not.',
      },
    },
    {
      label: 'Figure 3',
      page: null,
      sections: ['findings'],
      caption: { en: 'DQN\'s score on each of the 49 games, compared with a professional human tester.' },
      explanation: {
        en: 'One bar per game, as a percentage of the human tester\'s score, with 0% the score of random play. Games above 100% are ones DQN plays better than the tester, such as Breakout and Video Pinball; at the bottom are games such as Montezuma\'s Revenge, where it barely beats random.',
      },
    },
  ],
  editorial: {
    difficulty: 'intermediate',
    topics: ['reinforcement-learning', 'convolutional-neural-networks'],
    applications: ['games'],
    curious: true,
    headline: { en: 'One AI learned 49 Atari games from pixels alone', bn: 'শুধু পিক্সেল দেখে 49টি Atari গেম শিখল এক AI' },
    simple: 'The agent watches the screen, tries moves, and learns from the score which moves pay off, with no game rules given.',
    why: 'It launched deep reinforcement learning and led to AlphaGo.',
    problem: 'Reinforcement learning with neural networks was unstable on raw sensory input.',
    idea: 'Q-learning with a CNN, stabilised by experience replay and a target network.',
    method: ['A CNN maps screen pixels to the value of each action', 'Replay random past experiences to break correlations', 'Update a separate target network slowly'],
    findings: 'Human-level play on 29 of 49 games with the same network and settings.',
    limitations: 'Needs millions of frames; fails at games that need long-term planning.',
  },
  prerequisites: [
    { topic: 'Convolutional neural networks', why: 'The agent sees the screen through a CNN.', lesson: 'Convolutions by hand' },
    { topic: 'Gradient descent', why: 'Q-values are learned by gradient steps towards their targets.', lesson: 'Gradient descent in one minute' },
  ],
  cites: [
    { paper: 'alexnet', intent: 'background' },
    { paper: 'lenet', intent: 'background' },
  ],
};
