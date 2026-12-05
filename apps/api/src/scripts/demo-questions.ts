// The demo question bank: practice questions on the concepts the demo courses teach, so every
// course exam and concept exam has enough to ask (practice-seed.ts puts them in). Questions are
// matched by prompt, so editing a prompt adds a new question; the starter questions in
// seed-data.ts stay as they are.

import type { SeedQuestion } from './seed-data';

export const demoQuestions: SeedQuestion[] = [
  // ----- Attention mechanism -----
  {
    topic: 'Attention mechanism',
    kind: 'mcq',
    prompt: 'What does the softmax over attention scores give each query?',
    options: ['Weights over the positions that add up to 1', 'A single chosen position', 'A new set of keys', 'The loss for that token'],
    answer: 'Weights over the positions that add up to 1',
    explanation: 'Softmax turns the query’s scores into a probability distribution over positions. The output is the values averaged with those weights.',
  },
  {
    topic: 'Attention mechanism',
    kind: 'mcq',
    prompt: 'Why does multi-head attention use several heads?',
    options: [
      'Each head can attend to a different kind of relationship',
      'To spread the model over several GPUs',
      'To remove the need for positional encoding',
      'Each head handles one word of the sentence',
    ],
    answer: 'Each head can attend to a different kind of relationship',
    explanation: 'Each head has its own query, key and value projections, so heads can specialise: one may track syntax, another nearby words, another long-range links.',
  },

  // ----- Overfitting and regularisation -----
  {
    topic: 'Overfitting and regularisation',
    kind: 'mcq',
    prompt: 'Which of these usually reduces overfitting?',
    options: ['Adding more varied training data', 'Training for many more epochs', 'Making the model much larger', 'Removing the validation set'],
    answer: 'Adding more varied training data',
    explanation: 'More varied data makes memorising examples harder. Longer training and bigger models without regularisation usually make overfitting worse.',
  },
  {
    topic: 'Overfitting and regularisation',
    kind: 'mcq',
    prompt: 'What does early stopping watch to decide when to stop training?',
    options: ['The loss on held-out validation data', 'The training loss alone', 'The size of the gradients', 'The learning rate'],
    answer: 'The loss on held-out validation data',
    explanation: 'Training stops when the validation loss stops improving, before the model starts fitting noise in the training set.',
  },

  // ----- Convolutional neural networks -----
  {
    topic: 'Convolutional neural networks',
    kind: 'mcq',
    prompt: 'What does a max-pooling layer do?',
    options: ['Keeps the largest value in each small window', 'Adds a learned bias to every pixel', 'Flips the image horizontally', 'Turns the image grey'],
    answer: 'Keeps the largest value in each small window',
    explanation: 'Pooling shrinks the feature map by keeping the strongest response in each window, which also makes the network less sensitive to small shifts.',
  },
  {
    topic: 'Convolutional neural networks',
    kind: 'short',
    prompt: 'A 3×3 filter runs over a single-channel image. How many weights does the filter have, not counting the bias?',
    answer: '9',
    explanation: '3 × 3 = 9 weights, shared across every position of the image. Sharing them is why convolutions need far fewer parameters than dense layers.',
  },

  // ----- Gradient descent -----
  {
    topic: 'Gradient descent',
    kind: 'mcq',
    prompt: 'What happens if the learning rate is far too large?',
    options: ['The loss bounces around or blows up', 'Training becomes slow but steady', 'The model stops using its gradients', 'Nothing changes; only the direction matters'],
    answer: 'The loss bounces around or blows up',
    explanation: 'Huge steps overshoot the minimum, so the loss jumps around or diverges. A rate that is too small has the opposite problem: very slow progress.',
  },
  {
    topic: 'Gradient descent',
    kind: 'mcq',
    prompt: 'What does stochastic gradient descent compute at each step?',
    options: ['The gradient on a small random batch of examples', 'The gradient on the whole dataset', 'A random direction to move in', 'The second derivative of the loss'],
    answer: 'The gradient on a small random batch of examples',
    explanation: 'A mini-batch gives a noisy but cheap estimate of the full gradient, so the model takes many more steps for the same compute.',
  },

  // ----- Softmax -----
  {
    topic: 'Softmax',
    kind: 'mcq',
    prompt: 'Softmax is applied to the scores [2, 2]. What are the outputs?',
    options: ['0.5 and 0.5', '1 and 0', '2 and 2', '0.88 and 0.12'],
    answer: '0.5 and 0.5',
    explanation: 'Equal scores give equal probabilities: e² / (e² + e²) = 0.5 each.',
  },
  {
    topic: 'Softmax',
    kind: 'mcq',
    prompt: 'What happens to the softmax outputs if the same number is added to every score?',
    options: ['They stay the same', 'They all grow', 'They all shrink', 'The largest becomes 1'],
    answer: 'They stay the same',
    explanation: 'Softmax depends only on the differences between scores; the common factor cancels. Implementations subtract the largest score for this reason: it avoids overflow without changing the result.',
  },

  // ----- Backpropagation -----
  {
    topic: 'Backpropagation',
    kind: 'mcq',
    prompt: 'In which order does backpropagation compute the gradients?',
    options: ['From the output layer back to the input', 'From the input forward to the output', 'All layers at once, in random order', 'Only for the last layer'],
    answer: 'From the output layer back to the input',
    explanation: 'It starts from the loss and walks backwards, reusing each layer’s gradient to compute the one before it.',
  },
  {
    topic: 'Backpropagation',
    kind: 'mcq',
    prompt: 'What must be kept from the forward pass for backpropagation?',
    options: ['The activations of each layer', 'Only the final prediction', 'The learning rate schedule', 'Nothing; gradients come from the weights alone'],
    answer: 'The activations of each layer',
    explanation: 'Each layer’s local gradient depends on the values that flowed through it, so frameworks store activations in the forward pass. That is why training needs more memory than inference.',
  },

  // ----- Positional encoding -----
  {
    topic: 'Positional encoding',
    kind: 'mcq',
    prompt: 'In the original Transformer, what were the positional encodings built from?',
    options: ['Sine and cosine waves of different frequencies', 'Random numbers fixed at the start', 'The word’s place in the dictionary', 'One-hot vectors of the sentence length'],
    answer: 'Sine and cosine waves of different frequencies',
    explanation: 'Each dimension is a sine or cosine at its own frequency, so every position gets a distinct pattern and nearby positions get similar ones.',
  },
  {
    topic: 'Positional encoding',
    kind: 'mcq',
    prompt: 'How are positional encodings combined with the token embeddings in the original Transformer?',
    options: ['They are added together', 'They are multiplied together', 'They replace the embeddings', 'They are fed in as a separate sentence'],
    answer: 'They are added together',
    explanation: 'The encoding is added to each token’s embedding before the first layer, so one vector carries both what the token is and where it sits.',
  },

  // ----- Residual connections -----
  {
    topic: 'Residual connections',
    kind: 'mcq',
    prompt: 'Why do residual connections make very deep networks easier to train?',
    options: ['Gradients can flow back through the shortcut unchanged', 'They remove the need for an optimiser', 'They make every layer smaller', 'They stop the model from overfitting'],
    answer: 'Gradients can flow back through the shortcut unchanged',
    explanation: 'The identity shortcut gives the gradient a direct path to the early layers, so it doesn’t fade away on its way through dozens of layers.',
  },
  {
    topic: 'Residual connections',
    kind: 'mcq',
    prompt: 'If the layers inside a residual block learn to output zero, what does the block output?',
    options: ['Its input, unchanged', 'Zero', 'A random vector', 'The average of its inputs'],
    answer: 'Its input, unchanged',
    explanation: 'The block computes x + F(x). With F(x) = 0 it passes x straight through, which is why adding blocks need not make a residual network worse.',
  },

  // ----- Word embeddings -----
  {
    topic: 'Word embeddings',
    kind: 'mcq',
    prompt: 'What does a high cosine similarity between two word vectors usually mean?',
    options: ['The words appear in similar contexts', 'The words are spelled alike', 'The words are translations of each other', 'The words have the same length'],
    answer: 'The words appear in similar contexts',
    explanation: 'Embeddings are learned from the contexts words appear in, so words used in similar ways end up pointing in similar directions.',
  },
  {
    topic: 'Word embeddings',
    kind: 'mcq',
    prompt: 'What task is word2vec trained on?',
    options: ['Predicting a word from the words around it', 'Sorting words alphabetically', 'Counting the letters in each word', 'Translating sentences between languages'],
    answer: 'Predicting a word from the words around it',
    explanation: 'word2vec predicts a word from its neighbours (CBOW) or the neighbours from the word (skip-gram). The vectors that make these predictions good are the embeddings.',
  },

  // ----- Loss functions -----
  {
    topic: 'Loss functions',
    kind: 'mcq',
    prompt: 'Which loss is the usual choice for predicting a number, such as a house price?',
    options: ['Mean squared error', 'Cross-entropy', 'Accuracy', 'Hinge loss'],
    answer: 'Mean squared error',
    explanation: 'Mean squared error penalises the squared distance between prediction and target. Cross-entropy is for classification.',
  },
  {
    topic: 'Loss functions',
    kind: 'mcq',
    prompt: 'Which loss is the usual choice for classification with a softmax output?',
    options: ['Cross-entropy', 'Mean squared error', 'Mean absolute error', 'Cosine distance'],
    answer: 'Cross-entropy',
    explanation: 'Cross-entropy is the negative log of the probability given to the right class, so it punishes confident wrong answers hardest.',
  },
  {
    topic: 'Loss functions',
    kind: 'short',
    prompt: 'A model predicts 3 and 5, and the true values are 1 and 5. What is the mean squared error?',
    answer: '2',
    explanation: 'The errors are 2 and 0; squared, 4 and 0; their mean is (4 + 0) / 2 = 2.',
  },

  // ----- Machine learning basics -----
  {
    topic: 'Machine learning basics',
    kind: 'mcq',
    prompt: 'In supervised learning, what does every training example come with?',
    options: ['The right answer, called a label', 'A reward from an environment', 'Nothing but the input', 'A cluster number'],
    answer: 'The right answer, called a label',
    explanation: 'Supervised learning learns a mapping from inputs to labels. Unsupervised learning has no labels, and reinforcement learning learns from rewards.',
  },
  {
    topic: 'Machine learning basics',
    kind: 'mcq',
    prompt: 'Why is a test set kept apart from the training data?',
    options: ['To measure how the model does on data it has never seen', 'To make training faster', 'To store extra labels', 'To tune the learning rate during training'],
    answer: 'To measure how the model does on data it has never seen',
    explanation: 'A model can look perfect on the data it trained on. Only unseen data shows whether it generalises.',
  },
  {
    topic: 'Machine learning basics',
    kind: 'mcq',
    prompt: 'Grouping customers by their behaviour, without any labels, is an example of what?',
    options: ['Unsupervised learning', 'Supervised learning', 'Reinforcement learning', 'Transfer learning'],
    answer: 'Unsupervised learning',
    explanation: 'With no labels, the algorithm finds the structure on its own, as clustering does.',
  },

  // ----- Neural networks -----
  {
    topic: 'Neural networks',
    kind: 'mcq',
    prompt: 'Why does a neural network need non-linear activation functions?',
    options: [
      'Without them, stacked layers collapse into one linear function',
      'They make training use less memory',
      'They keep the weights positive',
      'They replace the loss function',
    ],
    answer: 'Without them, stacked layers collapse into one linear function',
    explanation: 'A chain of linear maps is still linear. Non-linearities such as ReLU are what let depth add expressive power.',
  },
  {
    topic: 'Neural networks',
    kind: 'mcq',
    prompt: 'What does ReLU output for an input of −3?',
    options: ['0', '−3', '3', '1'],
    answer: '0',
    explanation: 'ReLU is max(0, x): negative inputs become 0 and positive inputs pass through unchanged.',
  },
  {
    topic: 'Neural networks',
    kind: 'short',
    prompt: 'A dense layer takes 4 inputs and has 3 outputs. How many parameters does it have, counting the biases?',
    answer: '15',
    explanation: '4 × 3 = 12 weights, plus 3 biases (one per output): 15.',
  },

  // ----- Pre-training and fine-tuning -----
  {
    topic: 'Pre-training and fine-tuning',
    kind: 'mcq',
    prompt: 'What is a language model usually pre-trained to do?',
    options: ['Predict the next token in large amounts of text', 'Answer one company’s support tickets', 'Classify images', 'Translate between exactly two languages'],
    answer: 'Predict the next token in large amounts of text',
    explanation: 'Pre-training uses a simple self-supervised task on huge text collections. Predicting the next token pushes the model to learn grammar, facts and patterns.',
  },
  {
    topic: 'Pre-training and fine-tuning',
    kind: 'mcq',
    prompt: 'Why fine-tune a pre-trained model instead of training one from scratch?',
    options: [
      'It reuses what the model already learned, so far less data is needed',
      'Fine-tuning makes the model bigger',
      'Text models cannot be trained from scratch',
      'It removes the need for a test set',
    ],
    answer: 'It reuses what the model already learned, so far less data is needed',
    explanation: 'The pre-trained weights already hold general knowledge. Fine-tuning adapts them to the task with a small labelled dataset.',
  },
  {
    topic: 'Pre-training and fine-tuning',
    kind: 'mcq',
    prompt: 'Fine-tuning that trains only a few small added weights, as LoRA does, is called what?',
    options: ['Parameter-efficient fine-tuning', 'Pre-training', 'Distillation', 'Data augmentation'],
    answer: 'Parameter-efficient fine-tuning',
    explanation: 'Parameter-efficient methods freeze the original weights and train a few small extra matrices, which saves memory and storage.',
  },

  // ----- Tokenisation -----
  {
    topic: 'Tokenisation',
    kind: 'mcq',
    prompt: 'Why do most language models split text into subword tokens rather than whole words?',
    options: ['Rare and new words can still be built from known pieces', 'Subwords are easier for people to read', 'It makes every sentence the same length', 'Whole words don’t fit on a GPU'],
    answer: 'Rare and new words can still be built from known pieces',
    explanation: 'Subword vocabularies such as BPE keep common words whole and break rare ones into pieces, so no word is ever unknown.',
  },
  {
    topic: 'Tokenisation',
    kind: 'mcq',
    prompt: 'What does byte-pair encoding (BPE) keep merging while it builds its vocabulary?',
    options: ['The most frequent pair of adjacent symbols', 'The two longest words', 'Random pairs of letters', 'Words that rhyme'],
    answer: 'The most frequent pair of adjacent symbols',
    explanation: 'BPE starts from characters (or bytes) and keeps merging the most frequent adjacent pair into a new symbol until the vocabulary reaches its target size.',
  },
  {
    topic: 'Tokenisation',
    kind: 'mcq',
    prompt: 'What is a model’s context limit counted in?',
    options: ['Tokens, which are often parts of words', 'Sentences', 'Characters', 'Pages'],
    answer: 'Tokens, which are often parts of words',
    explanation: 'Context windows are measured in tokens. In English a token averages about three quarters of a word, so 1,000 tokens is roughly 750 words.',
  },

  // ----- Transformers -----
  {
    topic: 'Transformers',
    kind: 'mcq',
    prompt: 'What replaced recurrence in the Transformer architecture?',
    options: ['Self-attention', 'Convolutions only', 'Decision trees', 'Pooling layers'],
    answer: 'Self-attention',
    explanation: '“Attention Is All You Need” dropped recurrent layers: every token attends to every other token directly, so a whole sequence is processed in parallel.',
  },
  {
    topic: 'Transformers',
    kind: 'mcq',
    prompt: 'How does a decoder-only Transformer such as GPT stop a token from seeing the tokens after it?',
    options: ['A causal mask on the attention scores', 'A smaller vocabulary', 'Dropout on the inputs', 'Reading the sentence backwards'],
    answer: 'A causal mask on the attention scores',
    explanation: 'The mask sets the scores for later positions to minus infinity before the softmax, so each token attends only to itself and the tokens before it.',
  },
  {
    topic: 'Transformers',
    kind: 'mcq',
    prompt: 'What follows the attention sub-layer inside each Transformer block?',
    options: ['A position-wise feed-forward network', 'A convolution over the image', 'A recurrent layer', 'The final softmax over the vocabulary'],
    answer: 'A position-wise feed-forward network',
    explanation: 'Each block has attention, then a small two-layer feed-forward network applied to every position, each wrapped in a residual connection and normalisation.',
  },

  // ----- Logistic regression -----
  {
    topic: 'Logistic regression',
    kind: 'mcq',
    prompt: 'Which function turns logistic regression’s score into a probability?',
    options: ['The sigmoid', 'ReLU', 'The square root', 'The absolute value'],
    answer: 'The sigmoid',
    explanation: 'The sigmoid squashes any real number into the range 0 to 1, read as the probability of the positive class.',
  },
  {
    topic: 'Logistic regression',
    kind: 'mcq',
    prompt: 'Despite its name, what kind of task is logistic regression used for?',
    options: ['Classification', 'Predicting prices', 'Clustering', 'Reducing dimensions'],
    answer: 'Classification',
    explanation: 'It predicts the probability of a class, so it is a classifier. The name comes from regressing the log-odds.',
  },
  {
    topic: 'Logistic regression',
    kind: 'short',
    prompt: 'What does the sigmoid function output for an input of 0?',
    answer: '0.5',
    explanation: 'σ(0) = 1 / (1 + e⁰) = 1 / 2 = 0.5, the point where both classes are equally likely.',
  },

  // ----- Naive Bayes -----
  {
    topic: 'Naive Bayes',
    kind: 'mcq',
    prompt: 'What is “naive” about naive Bayes?',
    options: ['It assumes the features are independent once the class is known', 'It ignores how common each class is', 'It uses only one feature', 'It never updates its probabilities'],
    answer: 'It assumes the features are independent once the class is known',
    explanation: 'That independence is rarely true, but the classifier often works well anyway, and it makes training very cheap.',
  },
  {
    topic: 'Naive Bayes',
    kind: 'mcq',
    prompt: 'Naive Bayes is a classic choice for which task?',
    options: ['Spam filtering', 'Image segmentation', 'Playing chess', 'Generating images'],
    answer: 'Spam filtering',
    explanation: 'Word counts make good features, and the model is fast to train and to run, so it was long the standard spam filter.',
  },
  {
    topic: 'Naive Bayes',
    kind: 'mcq',
    prompt: 'Which rule does naive Bayes use to turn word likelihoods into a class probability?',
    options: ['Bayes’ theorem', 'The chain rule of calculus', 'Gradient descent', 'The kernel trick'],
    answer: 'Bayes’ theorem',
    explanation: 'Bayes’ theorem combines how common each class is with how likely the features are under that class, giving the probability of each class.',
  },

  // ----- Principal component analysis -----
  {
    topic: 'Principal component analysis',
    kind: 'mcq',
    prompt: 'What does the first principal component point along?',
    options: ['The direction of greatest variance in the data', 'The axis of the first feature', 'The direction of least variance', 'The line from the origin to the mean'],
    answer: 'The direction of greatest variance in the data',
    explanation: 'PCA finds perpendicular directions, ordered by how much of the data’s spread each one captures. The first captures the most.',
  },
  {
    topic: 'Principal component analysis',
    kind: 'mcq',
    prompt: 'Why is PCA often run before training a model?',
    options: ['To reduce many features to fewer while keeping most of the information', 'To label the data', 'To add more training examples', 'To make the model non-linear'],
    answer: 'To reduce many features to fewer while keeping most of the information',
    explanation: 'Keeping the top components compresses the data and removes redundancy, which can speed up training and cut noise.',
  },
  {
    topic: 'Principal component analysis',
    kind: 'mcq',
    prompt: 'What should usually be done to the features before PCA?',
    options: ['Standardise them to a common scale', 'Sort them alphabetically', 'Turn them into text', 'Remove every negative value'],
    answer: 'Standardise them to a common scale',
    explanation: 'PCA chases variance, so a feature measured in large units would dominate. Standardising puts every feature on an equal footing.',
  },

  // ----- Random forests -----
  {
    topic: 'Random forests',
    kind: 'mcq',
    prompt: 'How does a random forest make a classification?',
    options: ['Many decision trees vote, and the majority wins', 'One deep tree decides', 'It averages the training labels', 'It copies the nearest training example'],
    answer: 'Many decision trees vote, and the majority wins',
    explanation: 'Each tree sees a different sample of the data and random subsets of features. Combining their votes cancels out much of each tree’s error.',
  },
  {
    topic: 'Random forests',
    kind: 'mcq',
    prompt: 'What is bagging, used to build a random forest?',
    options: [
      'Training each tree on a random sample of the data drawn with replacement',
      'Saving all the trees in one file',
      'Training trees one after another to fix earlier errors',
      'Cutting off the deepest branches',
    ],
    answer: 'Training each tree on a random sample of the data drawn with replacement',
    explanation: 'Bootstrap aggregating gives every tree a slightly different dataset. Training trees in sequence to fix earlier errors is boosting, a different method.',
  },
  {
    topic: 'Random forests',
    kind: 'mcq',
    prompt: 'Compared with one deep decision tree, what does a random forest usually have?',
    options: ['Lower variance, so it overfits less', 'Higher variance', 'No settings to tune', 'Exactly the same predictions'],
    answer: 'Lower variance, so it overfits less',
    explanation: 'Averaging many decorrelated trees reduces variance, the main weakness of a single deep tree.',
  },

  // ----- Support vector machines -----
  {
    topic: 'Support vector machines',
    kind: 'mcq',
    prompt: 'What does a support vector machine look for between two classes?',
    options: ['The boundary with the widest margin', 'The boundary through the class means', 'The shortest path between two points', 'The centre of each cluster'],
    answer: 'The boundary with the widest margin',
    explanation: 'An SVM picks the separating boundary that stays as far as possible from the nearest points of each class.',
  },
  {
    topic: 'Support vector machines',
    kind: 'mcq',
    prompt: 'What are the support vectors?',
    options: ['The training points closest to the boundary', 'Every training point', 'The weights of the model', 'The points furthest from the boundary'],
    answer: 'The training points closest to the boundary',
    explanation: 'Only the points on or inside the margin decide where the boundary goes. Moving any other point leaves it where it is.',
  },
  {
    topic: 'Support vector machines',
    kind: 'mcq',
    prompt: 'What does the kernel trick let an SVM do?',
    options: ['Draw curved boundaries without computing new features directly', 'Train without any labels', 'Use fewer training points', 'Skip choosing a margin'],
    answer: 'Draw curved boundaries without computing new features directly',
    explanation: 'A kernel measures similarity as if the data were mapped into a higher-dimensional space, where a straight boundary can separate classes that are curved in the original one.',
  },
];
