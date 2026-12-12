// Hand-kept vocabulary for paper search, where the collection's own words and the embedding model
// are not enough: field acronyms (a model reads "CNN" as the news channel), synonyms between the
// words people search with and the words papers use, and technical words a spelling corrector
// would otherwise "fix" ("relu" is not a typo of "rely").

import { contentWords } from './text';

/** How a phrase is looked up in a query: its content words, which is what search keeps of a query ("text to speech" → "text speech"). */
const phraseKey = (phrase: string) => contentWords(phrase).join(' ');

/** Acronym → what it stands for. Searches go both ways: "CNN" finds "convolutional neural network" and back. */
export const ACRONYMS: Record<string, string[]> = {
  ai: ['artificial intelligence'],
  ml: ['machine learning'],
  dl: ['deep learning'],
  nn: ['neural network'],
  ann: ['artificial neural network'],
  dnn: ['deep neural network'],
  cnn: ['convolutional neural network', 'convolutional network'],
  convnet: ['convolutional network'],
  rnn: ['recurrent neural network'],
  lstm: ['long short-term memory'],
  gru: ['gated recurrent unit'],
  gan: ['generative adversarial network'],
  vae: ['variational autoencoder'],
  mlp: ['multilayer perceptron'],
  nlp: ['natural language processing'],
  nlu: ['natural language understanding'],
  cv: ['computer vision'],
  rl: ['reinforcement learning'],
  rlhf: ['reinforcement learning from human feedback'],
  llm: ['large language model'],
  llms: ['large language models'],
  lm: ['language model'],
  mlm: ['masked language model'],
  vlm: ['vision language model'],
  gpt: ['generative pre-trained transformer'],
  bert: ['bidirectional encoder representations from transformers'],
  vit: ['vision transformer'],
  resnet: ['residual network', 'residual learning'],
  sgd: ['stochastic gradient descent'],
  mse: ['mean squared error'],
  relu: ['rectified linear unit'],
  gnn: ['graph neural network'],
  moe: ['mixture of experts'],
  rag: ['retrieval augmented generation'],
  nmt: ['neural machine translation'],
  mt: ['machine translation'],
  qa: ['question answering'],
  asr: ['speech recognition'],
  tts: ['text to speech'],
  ocr: ['optical character recognition'],
  svm: ['support vector machine'],
  pca: ['principal component analysis'],
  knn: ['nearest neighbors'],
  kd: ['knowledge distillation'],
  lora: ['low-rank adaptation'],
  peft: ['parameter-efficient fine-tuning'],
  sft: ['supervised fine-tuning'],
  dpo: ['direct preference optimization'],
  ppo: ['proximal policy optimization'],
  dqn: ['deep q-network'],
  mdp: ['markov decision process'],
  ner: ['named entity recognition'],
  bpe: ['byte pair encoding'],
  ssl: ['self-supervised learning'],
  gpu: ['graphics processing unit'],
  tpu: ['tensor processing unit'],
  iou: ['intersection over union'],
  bleu: ['bilingual evaluation understudy'],
  ddpm: ['denoising diffusion probabilistic model'],
  seq2seq: ['sequence to sequence'],
  w2v: ['word2vec'],
  uav: ['unmanned aerial vehicle'],
  cot: ['chain of thought'],
  icl: ['in-context learning'],
  nsp: ['next sentence prediction'],
  batchnorm: ['batch normalization'],
  layernorm: ['layer normalization'],
};

/**
 * Words and phrases that mean the same for search, each group both ways: what a reader types
 * ("delivery", "pictures", "chatbot") and what papers say ("shipment", "images", "dialogue system").
 * Hand-kept like a search engine's synonym list, because the embedding model scores single words
 * too evenly to be trusted alone ("delivery" ~ "shipping" 0.889, ~ "carry" 0.885, ~ "deep" 0.876):
 * add a group when readers' words miss papers that `pnpm search:calibrate` shows should match.
 * Base forms only; search looks a word up through its family ("deliveries" → "delivery").
 */
const SYNONYM_GROUPS: string[][] = [
  ['delivery', 'shipping', 'shipment', 'courier', 'parcel', 'freight', 'logistics'],
  ['picture', 'image', 'photo', 'photograph'],
  ['video', 'footage'],
  ['car', 'vehicle', 'automobile'],
  ['drone', 'uav', 'unmanned aerial vehicle'],
  ['self-driving', 'driverless', 'autonomous driving', 'autonomous vehicle'],
  ['chatbot', 'dialogue system', 'conversational agent', 'chat assistant'],
  ['translate', 'translation', 'translating'],
  ['speech recognition', 'speech to text', 'transcription'],
  ['speech synthesis', 'text to speech'],
  ['face recognition', 'facial recognition'],
  ['fake news', 'misinformation', 'disinformation'],
  ['doctor', 'physician', 'clinician'],
  ['medical', 'clinical'],
  ['illness', 'disease'],
  ['mistake', 'error'],
  ['guess', 'predict', 'prediction', 'forecast'],
  ['fast', 'quick', 'rapid'],
  ['small', 'tiny', 'lightweight', 'compact'],
  ['summary', 'summarization', 'summarisation'],
  ['memorise', 'memorisation', 'overfitting'],
  ['recommendation', 'recommender', 'suggestion'],
  ['search engine', 'information retrieval'],
  ['sound', 'audio'],
  ['song', 'music'],
  ['robot', 'robotics'],
  ['emotion', 'sentiment', 'feeling'],
  ['money', 'finance', 'financial'],
  ['fraud', 'scam'],
  ['farming', 'agriculture'],
  ['climate change', 'global warming'],
  ['cyberattack', 'cybersecurity', 'hacking'],
  ['word vectors', 'word embeddings'],
];

/** Each word or phrase (by its content words) → the others of its groups. */
export const SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    const key = phraseKey(term);
    SYNONYMS.set(key, [...(SYNONYMS.get(key) ?? []), ...group.filter((other) => other !== term)]);
  }
}

/** Technical words that are spelt right even though no common-word list has them. */
export const TECHNICAL_WORDS = `relu softmax sigmoid tanh logit logits embedding embeddings tokenizer tokenizers tokenization tokenize
backprop backpropagation perceptron perceptrons autoencoder autoencoders autoregressive convolutional convolution convolutions
overfitting underfitting overfit regularization regularizer hyperparameter hyperparameters pretraining pretrained finetuning
finetune finetuned dataset datasets minibatch minibatches dropout adam adagrad rmsprop adamw optimizer optimizers word2vec
seq2seq transformer transformers multimodal multilingual unsupervised encoder encoders decoder decoders latent bayesian markov
stochastic imagenet cifar mnist wikitext glue squad superglue fewshot zeroshot prompting chatbot chatbots resnet alexnet vgg
yolo diffusion denoising generative discriminative classifier classifiers clustering kmeans quantization quantized distillation
pruning sparsity bidirectional residual normalization layernorm batchnorm positional multihead crossentropy subword wordpiece
bpe gpt bert vit lstm gru gan cnn rnn llm llms nlp rlhf moe lora rag vae mlp sgd gnn attention skipgram cbow glove fasttext
elmo xlnet roberta albert electra deberta llama mistral gemini claude chatgpt instructgpt codex dalle midjourney unet vqvae
contrastive embeddings nonlinearity nonlinear epoch epochs gradient gradients`
  .split(/\s+/)
  .filter(Boolean);

/** Each acronym's phrases (by their content words, as SYNONYMS) → the acronym. */
export const PHRASE_ACRONYM = new Map<string, string>(Object.entries(ACRONYMS).flatMap(([acronym, phrases]) => phrases.map((p) => [phraseKey(p), acronym] as const)));
