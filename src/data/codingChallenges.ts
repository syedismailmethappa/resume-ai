export type CodingCategory =
  | 'Arrays'
  | 'Strings'
  | 'Hash maps'
  | 'Sorting'
  | 'Searching'
  | 'Recursion'
  | 'Linked lists'
  | 'Trees'
  | 'SQL queries'
  | 'API development'
  | 'React concepts'
  | 'Django concepts';

export type CodingLang = 'javascript' | 'typescript' | 'python' | 'sql';

export interface CodingProblem {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  category: CodingCategory;
  description: string;
  examples: Array<{ input: string; output: string; explanation?: string }>;
  timeComplexity: string;
  spaceComplexity: string;
  defaultLang: CodingLang;
  starterCode: Record<CodingLang, string>;
  functionName?: string;
  testCases?: Array<{ args: unknown[]; expected: unknown }>;
}

const makeStub = (
  js: string,
  py: string,
  sql = '-- Switch language to JavaScript, TypeScript, or Python for this challenge.',
  ts?: string
): Record<CodingLang, string> => ({
  javascript: js,
  typescript: ts || js,
  python: py,
  sql,
});

export const CODING_PROBLEMS: CodingProblem[] = [
  // Arrays (4)
  {
    id: 'max-subarray',
    title: 'Maximum Subarray Sum',
    difficulty: 'Medium',
    category: 'Arrays',
    description: 'Given an integer array nums, find the contiguous subarray with the largest sum and return its sum.',
    examples: [{ input: '[-2,1,-3,4,-1,2,1,-5,4]', output: '6', explanation: '[4,-1,2,1] sums to 6.' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    defaultLang: 'javascript',
    functionName: 'maxSubArray',
    testCases: [
      { args: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], expected: 6 },
      { args: [[1]], expected: 1 },
      { args: [[-5, -2, -8]], expected: -2 },
    ],
    starterCode: makeStub(
      `function maxSubArray(nums) {\n  let best = nums[0], curr = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    curr = Math.max(nums[i], curr + nums[i]);\n    best = Math.max(best, curr);\n  }\n  return best;\n}`,
      `def max_sub_array(nums):\n    best = curr = nums[0]\n    for n in nums[1:]:\n        curr = max(n, curr + n)\n        best = max(best, curr)\n    return best`,
      undefined,
      `function maxSubArray(nums: number[]): number {\n  let best = nums[0], curr = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    curr = Math.max(nums[i], curr + nums[i]);\n    best = Math.max(best, curr);\n  }\n  return best;\n}`
    ),
  },
  {
    id: 'rotate-array',
    title: 'Rotate Array Right by K',
    difficulty: 'Medium',
    category: 'Arrays',
    description: 'Rotate an array nums to the right by k steps and return the rotated array.',
    examples: [{ input: 'nums = [1,2,3,4,5,6,7], k = 3', output: '[5,6,7,1,2,3,4]' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
    defaultLang: 'javascript',
    functionName: 'rotateArray',
    testCases: [
      { args: [[1, 2, 3, 4, 5, 6, 7], 3], expected: [5, 6, 7, 1, 2, 3, 4] },
      { args: [[1, 2], 5], expected: [2, 1] },
    ],
    starterCode: makeStub(
      `function rotateArray(nums, k) {\n  const n = nums.length;\n  if (!n) return nums;\n  const shift = ((k % n) + n) % n;\n  return nums.slice(n - shift).concat(nums.slice(0, n - shift));\n}`,
      `def rotate_array(nums, k):\n    n = len(nums)\n    if not n:\n        return nums\n    shift = k % n\n    return nums[-shift:] + nums[:-shift]`
    ),
  },
  {
    id: 'move-zeroes',
    title: 'Move Zeroes to End',
    difficulty: 'Easy',
    category: 'Arrays',
    description: 'Move all 0s to the end of the array while preserving the relative order of non-zero elements.',
    examples: [{ input: '[0,1,0,3,12]', output: '[1,3,12,0,0]' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    defaultLang: 'javascript',
    functionName: 'moveZeroes',
    testCases: [
      { args: [[0, 1, 0, 3, 12]], expected: [1, 3, 12, 0, 0] },
      { args: [[0, 0, 1]], expected: [1, 0, 0] },
    ],
    starterCode: makeStub(
      `function moveZeroes(nums) {\n  const out = [...nums];\n  let pos = 0;\n  for (let i = 0; i < out.length; i++) {\n    if (out[i] !== 0) {\n      [out[pos], out[i]] = [out[i], out[pos]];\n      pos++;\n    }\n  }\n  return out;\n}`,
      `def move_zeroes(nums):\n    pos = 0\n    for i in range(len(nums)):\n        if nums[i] != 0:\n            nums[pos], nums[i] = nums[i], nums[pos]\n            pos += 1\n    return nums`
    ),
  },
  {
    id: 'product-except-self',
    title: 'Product of Array Except Self',
    difficulty: 'Medium',
    category: 'Arrays',
    description: 'Return an array output such that output[i] equals the product of all elements of nums except nums[i], without using division.',
    examples: [{ input: '[1,2,3,4]', output: '[24,12,8,6]' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1) extra',
    defaultLang: 'javascript',
    functionName: 'productExceptSelf',
    testCases: [
      { args: [[1, 2, 3, 4]], expected: [24, 12, 8, 6] },
      { args: [[-1, 1, 0, -3, 3]], expected: [0, 0, 9, 0, 0] },
    ],
    starterCode: makeStub(
      `function productExceptSelf(nums) {\n  const res = new Array(nums.length).fill(1);\n  let prefix = 1;\n  for (let i = 0; i < nums.length; i++) {\n    res[i] = prefix;\n    prefix *= nums[i];\n  }\n  let suffix = 1;\n  for (let i = nums.length - 1; i >= 0; i--) {\n    res[i] *= suffix;\n    suffix *= nums[i];\n  }\n  return res.map(v => Object.is(v, -0) ? 0 : v);\n}`,
      `def product_except_self(nums):\n    res = [1] * len(nums)\n    prefix = 1\n    for i, n in enumerate(nums):\n        res[i] = prefix\n        prefix *= n\n    suffix = 1\n    for i in range(len(nums) - 1, -1, -1):\n        res[i] *= suffix\n        suffix *= nums[i]\n    return res`
    ),
  },
  // Strings (3)
  {
    id: 'valid-palindrome',
    title: 'Valid Alphanumeric Palindrome',
    difficulty: 'Easy',
    category: 'Strings',
    description: 'Determine if a string is a palindrome after converting to lowercase and removing non-alphanumeric characters.',
    examples: [{ input: '"A man, a plan, a canal: Panama"', output: 'true' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    defaultLang: 'javascript',
    functionName: 'isPalindrome',
    testCases: [
      { args: ['A man, a plan, a canal: Panama'], expected: true },
      { args: ['race a car'], expected: false },
    ],
    starterCode: makeStub(
      `function isPalindrome(s) {\n  const clean = s.toLowerCase().replace(/[^a-z0-9]/g, '');\n  let l = 0, r = clean.length - 1;\n  while (l < r) {\n    if (clean[l++] !== clean[r--]) return false;\n  }\n  return true;\n}`,
      `def is_palindrome(s):\n    clean = [c.lower() for c in s if c.isalnum()]\n    return clean == clean[::-1]`
    ),
  },
  {
    id: 'longest-substring-unique',
    title: 'Longest Substring Without Repeating Characters',
    difficulty: 'Medium',
    category: 'Strings',
    description: 'Return the length of the longest substring without duplicate characters.',
    examples: [{ input: '"abcabcbb"', output: '3', explanation: '"abc"' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(min(n, charset))',
    defaultLang: 'javascript',
    functionName: 'lengthOfLongestSubstring',
    testCases: [
      { args: ['abcabcbb'], expected: 3 },
      { args: ['bbbbb'], expected: 1 },
      { args: ['pwwkew'], expected: 3 },
    ],
    starterCode: makeStub(
      `function lengthOfLongestSubstring(s) {\n  const last = new Map();\n  let left = 0, best = 0;\n  for (let r = 0; r < s.length; r++) {\n    if (last.has(s[r]) && last.get(s[r]) >= left) {\n      left = last.get(s[r]) + 1;\n    }\n    last.set(s[r], r);\n    best = Math.max(best, r - left + 1);\n  }\n  return best;\n}`,
      `def length_of_longest_substring(s):\n    last = {}\n    left = best = 0\n    for r, ch in enumerate(s):\n        if ch in last and last[ch] >= left:\n            left = last[ch] + 1\n        last[ch] = r\n        best = max(best, r - left + 1)\n    return best`
    ),
  },
  {
    id: 'valid-parentheses',
    title: 'Valid Parentheses',
    difficulty: 'Easy',
    category: 'Strings',
    description: 'Given a string containing (), {}, and [], determine whether all brackets close in valid order.',
    examples: [{ input: '"({[]})"', output: 'true' }, { input: '"(]"', output: 'false' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
    defaultLang: 'javascript',
    functionName: 'isValid',
    testCases: [
      { args: ['()[]{}'], expected: true },
      { args: ['({[]})'], expected: true },
      { args: ['(]'], expected: false },
    ],
    starterCode: makeStub(
      `function isValid(s) {\n  const stack = [];\n  const map = { ')': '(', '}': '{', ']': '[' };\n  for (const ch of s) {\n    if (ch in map) {\n      if (stack.pop() !== map[ch]) return false;\n    } else {\n      stack.push(ch);\n    }\n  }\n  return stack.length === 0;\n}`,
      `def is_valid(s):\n    stack = []\n    pairs = {')': '(', '}': '{', ']': '['}\n    for ch in s:\n        if ch in pairs:\n            if not stack or stack.pop() != pairs[ch]:\n                return False\n        else:\n            stack.append(ch)\n    return not stack`
    ),
  },
  // Hash maps (3)
  {
    id: 'two-sum',
    title: 'Two Sum Indices',
    difficulty: 'Easy',
    category: 'Hash maps',
    description: 'Return indices of the two numbers in nums that add up to target.',
    examples: [{ input: 'nums = [2,7,11,15], target = 9', output: '[0,1]' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
    defaultLang: 'javascript',
    functionName: 'twoSum',
    testCases: [
      { args: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { args: [[3, 2, 4], 6], expected: [1, 2] },
    ],
    starterCode: makeStub(
      `function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}`,
      `def two_sum(nums, target):\n    seen = {}\n    for i, n in enumerate(nums):\n        need = target - n\n        if need in seen:\n            return [seen[need], i]\n        seen[n] = i\n    return []`
    ),
  },
  {
    id: 'group-anagrams',
    title: 'Group Anagrams',
    difficulty: 'Medium',
    category: 'Hash maps',
    description: 'Group words that are anagrams of each other.',
    examples: [{ input: '["eat","tea","tan","ate","nat","bat"]', output: '[["ate","eat","tea"],["bat"],["nat","tan"]]' }],
    timeComplexity: 'O(n * k log k)',
    spaceComplexity: 'O(n * k)',
    defaultLang: 'javascript',
    functionName: 'groupAnagrams',
    testCases: [
      {
        args: [['eat', 'tea', 'tan', 'ate', 'nat', 'bat']],
        expected: [['ate', 'eat', 'tea'], ['bat'], ['nat', 'tan']],
      },
    ],
    starterCode: makeStub(
      `function groupAnagrams(strs) {\n  const map = new Map();\n  for (const w of strs) {\n    const key = w.split('').sort().join('');\n    if (!map.has(key)) map.set(key, []);\n    map.get(key).push(w);\n  }\n  return Array.from(map.values()).map(g => g.sort()).sort((a, b) => a[0].localeCompare(b[0]));\n}`,
      `from collections import defaultdict\n\ndef group_anagrams(strs):\n    groups = defaultdict(list)\n    for w in strs:\n        groups[''.join(sorted(w))].append(w)\n    return list(groups.values())`
    ),
  },
  {
    id: 'first-unique-char',
    title: 'First Non-Repeating Character',
    difficulty: 'Easy',
    category: 'Hash maps',
    description: 'Return the index of the first character appearing only once in string s, or -1 if none.',
    examples: [{ input: '"careerpilot"', output: '0' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    defaultLang: 'javascript',
    functionName: 'firstUniqChar',
    testCases: [
      { args: ['careerpilot'], expected: 0 },
      { args: ['aabb'], expected: -1 },
    ],
    starterCode: makeStub(
      `function firstUniqChar(s) {\n  const freq = new Map();\n  for (const c of s) freq.set(c, (freq.get(c) || 0) + 1);\n  for (let i = 0; i < s.length; i++) if (freq.get(s[i]) === 1) return i;\n  return -1;\n}`,
      `from collections import Counter\n\ndef first_uniq_char(s):\n    counts = Counter(s)\n    for i, c in enumerate(s):\n        if counts[c] == 1:\n            return i\n    return -1`
    ),
  },
  // Sorting (2)
  {
    id: 'merge-intervals',
    title: 'Merge Overlapping Intervals',
    difficulty: 'Medium',
    category: 'Sorting',
    description: 'Given an array of intervals [start, end], merge all overlapping intervals.',
    examples: [{ input: '[[1,3],[2,6],[8,10],[15,18]]', output: '[[1,6],[8,10],[15,18]]' }],
    timeComplexity: 'O(n log n)',
    spaceComplexity: 'O(n)',
    defaultLang: 'javascript',
    functionName: 'mergeIntervals',
    testCases: [
      { args: [[[1, 3], [2, 6], [8, 10], [15, 18]]], expected: [[1, 6], [8, 10], [15, 18]] },
      { args: [[[1, 4], [4, 5]]], expected: [[1, 5]] },
    ],
    starterCode: makeStub(
      `function mergeIntervals(intervals) {\n  if (!intervals.length) return [];\n  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);\n  const out = [[...sorted[0]]];\n  for (let i = 1; i < sorted.length; i++) {\n    const last = out[out.length - 1];\n    if (sorted[i][0] <= last[1]) last[1] = Math.max(last[1], sorted[i][1]);\n    else out.push([...sorted[i]]);\n  }\n  return out;\n}`,
      `def merge_intervals(intervals):\n    intervals.sort(key=lambda x: x[0])\n    out = []\n    for start, end in intervals:\n        if not out or start > out[-1][1]:\n            out.append([start, end])\n        else:\n            out[-1][1] = max(out[-1][1], end)\n    return out`
    ),
  },
  {
    id: 'kth-largest',
    title: 'Kth Largest Element',
    difficulty: 'Medium',
    category: 'Sorting',
    description: 'Return the kth largest element in an unsorted integer array.',
    examples: [{ input: 'nums = [3,2,1,5,6,4], k = 2', output: '5' }],
    timeComplexity: 'O(n log n) sort / O(n) quickselect',
    spaceComplexity: 'O(1)',
    defaultLang: 'javascript',
    functionName: 'findKthLargest',
    testCases: [
      { args: [[3, 2, 1, 5, 6, 4], 2], expected: 5 },
      { args: [[3, 2, 3, 1, 2, 4, 5, 5, 6], 4], expected: 4 },
    ],
    starterCode: makeStub(
      `function findKthLargest(nums, k) {\n  return [...nums].sort((a, b) => b - a)[k - 1];\n}`,
      `import heapq\n\ndef find_kth_largest(nums, k):\n    return heapq.nlargest(k, nums)[-1]`
    ),
  },
  // Searching (3)
  {
    id: 'binary-search',
    title: 'Binary Search Target Index',
    difficulty: 'Easy',
    category: 'Searching',
    description: 'Return the index of target in sorted array nums, or -1 if absent.',
    examples: [{ input: 'nums = [-1,0,3,5,9,12], target = 9', output: '4' }],
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(1)',
    defaultLang: 'javascript',
    functionName: 'binarySearch',
    testCases: [
      { args: [[-1, 0, 3, 5, 9, 12], 9], expected: 4 },
      { args: [[-1, 0, 3, 5, 9, 12], 2], expected: -1 },
    ],
    starterCode: makeStub(
      `function binarySearch(nums, target) {\n  let l = 0, r = nums.length - 1;\n  while (l <= r) {\n    const m = Math.floor((l + r) / 2);\n    if (nums[m] === target) return m;\n    if (nums[m] < target) l = m + 1;\n    else r = m - 1;\n  }\n  return -1;\n}`,
      `def binary_search(nums, target):\n    l, r = 0, len(nums) - 1\n    while l <= r:\n        m = (l + r) // 2\n        if nums[m] == target:\n            return m\n        if nums[m] < target:\n            l = m + 1\n        else:\n            r = m - 1\n    return -1`
    ),
  },
  {
    id: 'rotated-array-min',
    title: 'Find Minimum in Rotated Sorted Array',
    difficulty: 'Medium',
    category: 'Searching',
    description: 'Find the minimum element in a rotated sorted array of unique integers in O(log n) time.',
    examples: [{ input: '[4,5,6,7,0,1,2]', output: '0' }],
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(1)',
    defaultLang: 'javascript',
    functionName: 'findMin',
    testCases: [
      { args: [[4, 5, 6, 7, 0, 1, 2]], expected: 0 },
      { args: [[3, 4, 5, 1, 2]], expected: 1 },
    ],
    starterCode: makeStub(
      `function findMin(nums) {\n  let l = 0, r = nums.length - 1;\n  while (l < r) {\n    const m = Math.floor((l + r) / 2);\n    if (nums[m] > nums[r]) l = m + 1;\n    else r = m;\n  }\n  return nums[l];\n}`,
      `def find_min(nums):\n    l, r = 0, len(nums) - 1\n    while l < r:\n        m = (l + r) // 2\n        if nums[m] > nums[r]:\n            l = m + 1\n        else:\n            r = m\n    return nums[l]`
    ),
  },
  {
    id: 'search-insert-pos',
    title: 'Search Insert Position',
    difficulty: 'Easy',
    category: 'Searching',
    description: 'Return the index where target is found in sorted nums, or the index where it would be inserted in order.',
    examples: [{ input: 'nums = [1,3,5,6], target = 2', output: '1' }],
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(1)',
    defaultLang: 'javascript',
    functionName: 'searchInsert',
    testCases: [
      { args: [[1, 3, 5, 6], 5], expected: 2 },
      { args: [[1, 3, 5, 6], 2], expected: 1 },
    ],
    starterCode: makeStub(
      `function searchInsert(nums, target) {\n  let l = 0, r = nums.length;\n  while (l < r) {\n    const m = Math.floor((l + r) / 2);\n    if (nums[m] < target) l = m + 1;\n    else r = m;\n  }\n  return l;\n}`,
      `def search_insert(nums, target):\n    l, r = 0, len(nums)\n    while l < r:\n        m = (l + r) // 2\n        if nums[m] < target:\n            l = m + 1\n        else:\n            r = m\n    return l`
    ),
  },
  // Recursion (2)
  {
    id: 'climbing-stairs',
    title: 'Climbing Stairs Ways',
    difficulty: 'Easy',
    category: 'Recursion',
    description: 'You can climb 1 or 2 steps at a time. Return the number of distinct ways to reach step n.',
    examples: [{ input: 'n = 5', output: '8' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    defaultLang: 'javascript',
    functionName: 'climbStairs',
    testCases: [
      { args: [2], expected: 2 },
      { args: [5], expected: 8 },
    ],
    starterCode: makeStub(
      `function climbStairs(n) {\n  if (n <= 2) return n;\n  let a = 1, b = 2;\n  for (let i = 3; i <= n; i++) [a, b] = [b, a + b];\n  return b;\n}`,
      `def climb_stairs(n):\n    if n <= 2:\n        return n\n    a, b = 1, 2\n    for _ in range(3, n + 1):\n        a, b = b, a + b\n    return b`
    ),
  },
  {
    id: 'flatten-nested-array',
    title: 'Deep Flatten Nested Array',
    difficulty: 'Medium',
    category: 'Recursion',
    description: 'Recursively flatten an arbitrarily nested array of integers into a single-level array.',
    examples: [{ input: '[1,[2,[3,4]],5]', output: '[1,2,3,4,5]' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(depth + n)',
    defaultLang: 'javascript',
    functionName: 'flattenDeep',
    testCases: [
      { args: [[1, [2, [3, 4]], 5]], expected: [1, 2, 3, 4, 5] },
      { args: [[[], [1], [[2]]]], expected: [1, 2] },
    ],
    starterCode: makeStub(
      `function flattenDeep(arr) {\n  const out = [];\n  for (const el of arr) {\n    if (Array.isArray(el)) out.push(...flattenDeep(el));\n    else out.push(el);\n  }\n  return out;\n}`,
      `def flatten_deep(arr):\n    out = []\n    for el in arr:\n        if isinstance(el, list):\n            out.extend(flatten_deep(el))\n        else:\n            out.append(el)\n    return out`
    ),
  },
  // Linked lists (2)
  {
    id: 'reverse-linked-list',
    title: 'Reverse Singly Linked List',
    difficulty: 'Easy',
    category: 'Linked lists',
    description: 'Reverse a singly linked list in place and return the new head node.',
    examples: [{ input: '1 -> 2 -> 3 -> null', output: '3 -> 2 -> 1 -> null' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    defaultLang: 'python',
    starterCode: makeStub(
      `function reverseList(head) {\n  let prev = null, curr = head;\n  while (curr) {\n    const next = curr.next;\n    curr.next = prev;\n    prev = curr;\n    curr = next;\n  }\n  return prev;\n}`,
      `def reverse_list(head):\n    prev, curr = None, head\n    while curr:\n        nxt = curr.next\n        curr.next = prev\n        prev = curr\n        curr = nxt\n    return prev`
    ),
  },
  {
    id: 'detect-cycle-linked-list',
    title: 'Detect Cycle in Linked List',
    difficulty: 'Easy',
    category: 'Linked lists',
    description: 'Use Floyd’s tortoise-and-hare pointers to detect whether a linked list contains a cycle.',
    examples: [{ input: 'head = [3,2,0,-4], tail connects to index 1', output: 'true' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    defaultLang: 'python',
    starterCode: makeStub(
      `function hasCycle(head) {\n  let slow = head, fast = head;\n  while (fast && fast.next) {\n    slow = slow.next;\n    fast = fast.next.next;\n    if (slow === fast) return true;\n  }\n  return false;\n}`,
      `def has_cycle(head):\n    slow = fast = head\n    while fast and fast.next:\n        slow = slow.next\n        fast = fast.next.next\n        if slow is fast:\n            return True\n    return False`
    ),
  },
  // Trees (3)
  {
    id: 'max-depth-binary-tree',
    title: 'Maximum Depth of Binary Tree',
    difficulty: 'Easy',
    category: 'Trees',
    description: 'Return the number of nodes along the longest path from the root node down to the farthest leaf node.',
    examples: [{ input: '[3,9,20,null,null,15,7]', output: '3' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(h)',
    defaultLang: 'python',
    starterCode: makeStub(
      `function maxDepth(root) {\n  if (!root) return 0;\n  return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));\n}`,
      `def max_depth(root):\n    if not root:\n        return 0\n    return 1 + max(max_depth(root.left), max_depth(root.right))`
    ),
  },
  {
    id: 'validate-bst',
    title: 'Validate Binary Search Tree',
    difficulty: 'Medium',
    category: 'Trees',
    description: 'Determine whether a binary tree satisfies strict BST ordering at every node.',
    examples: [{ input: '[2,1,3]', output: 'true' }, { input: '[5,1,4,null,null,3,6]', output: 'false' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(h)',
    defaultLang: 'python',
    starterCode: makeStub(
      `function isValidBST(node, low = -Infinity, high = Infinity) {\n  if (!node) return true;\n  if (node.val <= low || node.val >= high) return false;\n  return isValidBST(node.left, low, node.val) && isValidBST(node.right, node.val, high);\n}`,
      `def is_valid_bst(node, low=float('-inf'), high=float('inf')):\n    if not node:\n        return True\n    if not (low < node.val < high):\n        return False\n    return is_valid_bst(node.left, low, node.val) and is_valid_bst(node.right, node.val, high)`
    ),
  },
  {
    id: 'level-order-traversal',
    title: 'Binary Tree Level Order Traversal',
    difficulty: 'Medium',
    category: 'Trees',
    description: 'Return node values grouped level by level from left to right using BFS.',
    examples: [{ input: '[3,9,20,null,null,15,7]', output: '[[3],[9,20],[15,7]]' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
    defaultLang: 'python',
    starterCode: makeStub(
      `function levelOrder(root) {\n  if (!root) return [];\n  const q = [root], res = [];\n  while (q.length) {\n    const size = q.length, level = [];\n    for (let i = 0; i < size; i++) {\n      const n = q.shift();\n      level.push(n.val);\n      if (n.left) q.push(n.left);\n      if (n.right) q.push(n.right);\n    }\n    res.push(level);\n  }\n  return res;\n}`,
      `from collections import deque\n\ndef level_order(root):\n    if not root:\n        return []\n    q, res = deque([root]), []\n    while q:\n        level = []\n        for _ in range(len(q)):\n            node = q.popleft()\n            level.append(node.val)\n            if node.left: q.append(node.left)\n            if node.right: q.append(node.right)\n        res.append(level)\n    return res`
    ),
  },
  // SQL queries (3)
  {
    id: 'second-highest-salary',
    title: 'Second Highest Distinct Salary',
    difficulty: 'Medium',
    category: 'SQL queries',
    description: 'Return the second highest distinct salary from employees(id, name, department, salary), or NULL if absent.',
    examples: [{ input: 'salaries [90000, 120000, 120000, 75000]', output: '90000' }],
    timeComplexity: 'O(n log n)',
    spaceComplexity: 'O(n)',
    defaultLang: 'sql',
    starterCode: makeStub(
      `// Switch language to SQL for this relational query problem.`,
      `# Switch language to SQL for this relational query problem.`,
      `WITH ranked AS (\n  SELECT DISTINCT salary,\n         DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk\n  FROM employees\n)\nSELECT MAX(salary) AS second_highest_salary\nFROM ranked\nWHERE rnk = 2;`
    ),
  },
  {
    id: 'duplicate-emails',
    title: 'Find Duplicate Account Emails',
    difficulty: 'Easy',
    category: 'SQL queries',
    description: 'List every email appearing more than once in users(id, email).',
    examples: [{ input: '["a@x.com","b@x.com","a@x.com"]', output: '["a@x.com"]' }],
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
    defaultLang: 'sql',
    starterCode: makeStub(
      `// Switch language to SQL.`,
      `# Switch language to SQL.`,
      `SELECT email, COUNT(*) AS total\nFROM users\nGROUP BY email\nHAVING COUNT(*) > 1;`
    ),
  },
  {
    id: 'top-three-per-dept',
    title: 'Top 3 Earners Per Department',
    difficulty: 'Hard',
    category: 'SQL queries',
    description: 'Return employees whose salary falls within the top 3 distinct salaries in their department.',
    examples: [{ input: 'employees + departments tables', output: 'department, employee_name, salary' }],
    timeComplexity: 'O(n log n)',
    spaceComplexity: 'O(n)',
    defaultLang: 'sql',
    starterCode: makeStub(
      `// Switch language to SQL.`,
      `# Switch language to SQL.`,
      `WITH dept_ranked AS (\n  SELECT d.name AS department, e.name AS employee, e.salary,\n         DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS rnk\n  FROM employees e\n  JOIN departments d ON d.id = e.department_id\n)\nSELECT department, employee, salary\nFROM dept_ranked\nWHERE rnk <= 3;`
    ),
  },
  // API development (2)
  {
    id: 'rest-pagination-design',
    title: 'Cursor Pagination Endpoint',
    difficulty: 'Medium',
    category: 'API development',
    description: 'Design a pure helper that slices an ordered list using an opaque cursor and page size, returning { items, nextCursor }.',
    examples: [{ input: 'items [1..10], limit 3', output: '{ items: [1,2,3], nextCursor: ... }' }],
    timeComplexity: 'O(limit)',
    spaceComplexity: 'O(limit)',
    defaultLang: 'javascript',
    functionName: 'paginateCursor',
    testCases: [
      { args: [['a', 'b', 'c', 'd'], 0, 2], expected: { items: ['a', 'b'], nextCursor: 2 } },
      { args: [['a', 'b', 'c'], 2, 2], expected: { items: ['c'], nextCursor: null } },
    ],
    starterCode: makeStub(
      `function paginateCursor(rows, cursor = 0, limit = 10) {\n  const slice = rows.slice(cursor, cursor + limit);\n  const next = cursor + limit < rows.length ? cursor + limit : null;\n  return { items: slice, nextCursor: next };\n}`,
      `def paginate_cursor(rows, cursor=0, limit=10):\n    chunk = rows[cursor:cursor + limit]\n    nxt = cursor + limit if cursor + limit < len(rows) else None\n    return {"items": chunk, "nextCursor": nxt}`
    ),
  },
  {
    id: 'rate-limiter-token-bucket',
    title: 'Token Bucket Rate Limiter',
    difficulty: 'Hard',
    category: 'API development',
    description: 'Implement a token bucket decision helper checking whether a request at timestampMs is permitted.',
    examples: [{ input: 'capacity 5, refill 1/sec', output: 'allow/deny + updated bucket' }],
    timeComplexity: 'O(1)',
    spaceComplexity: 'O(1)',
    defaultLang: 'javascript',
    starterCode: makeStub(
      `function allowRequest(bucket, nowMs, refillPerSec = 1, capacity = 5) {\n  const elapsedSec = Math.max(0, (nowMs - bucket.lastRefillMs) / 1000);\n  const tokens = Math.min(capacity, bucket.tokens + elapsedSec * refillPerSec);\n  if (tokens < 1) return { allowed: false, tokens, lastRefillMs: nowMs };\n  return { allowed: true, tokens: tokens - 1, lastRefillMs: nowMs };\n}`,
      `def allow_request(bucket, now_ms, refill_per_sec=1.0, capacity=5.0):\n    elapsed = max(0.0, (now_ms - bucket["last_refill_ms"]) / 1000.0)\n    tokens = min(capacity, bucket["tokens"] + elapsed * refill_per_sec)\n    if tokens < 1.0:\n        return {"allowed": False, "tokens": tokens, "last_refill_ms": now_ms}\n    return {"allowed": True, "tokens": tokens - 1.0, "last_refill_ms": now_ms}`
    ),
  },
  // React concepts (2)
  {
    id: 'react-debounced-search',
    title: 'Custom React useDebounce Hook',
    difficulty: 'Easy',
    category: 'React concepts',
    description: 'Implement a clean useDebounce(value, delayMs) hook that prevents firing search API calls on every keystroke.',
    examples: [{ input: 'value = "react", delayMs = 300', output: 'debounced value after 300ms pause' }],
    timeComplexity: 'O(1)',
    spaceComplexity: 'O(1)',
    defaultLang: 'typescript',
    starterCode: makeStub(
      `import { useEffect, useState } from 'react';\n\nexport function useDebounce(value, delayMs = 300) {\n  const [debounced, setDebounced] = useState(value);\n  useEffect(() => {\n    const id = setTimeout(() => setDebounced(value), delayMs);\n    return () => clearTimeout(id);\n  }, [value, delayMs]);\n  return debounced;\n}`,
      `# React concept challenge — switch to JavaScript or TypeScript.`,
      undefined,
      `import { useEffect, useState } from 'react';\n\nexport function useDebounce<T>(value: T, delayMs = 300): T {\n  const [debounced, setDebounced] = useState<T>(value);\n  useEffect(() => {\n    const id = setTimeout(() => setDebounced(value), delayMs);\n    return () => clearTimeout(id);\n  }, [value, delayMs]);\n  return debounced;\n}`
    ),
  },
  {
    id: 'react-optimistic-toggle',
    title: 'Safe Abortable Fetch Effect',
    difficulty: 'Medium',
    category: 'React concepts',
    description: 'Write a React data-fetching effect using AbortController to avoid race conditions when query parameters change quickly.',
    examples: [{ input: 'rapid query changes', output: 'only latest response updates state' }],
    timeComplexity: 'O(1)',
    spaceComplexity: 'O(1)',
    defaultLang: 'typescript',
    starterCode: makeStub(
      `useEffect(() => {\n  const controller = new AbortController();\n  fetch(\`/api/v1/jobs/?q=\${encodeURIComponent(query)}\`, { signal: controller.signal })\n    .then(r => r.json())\n    .then(setData)\n    .catch(err => {\n      if (err.name !== 'AbortError') setError(err.message);\n    });\n  return () => controller.abort();\n}, [query]);`,
      `# React concept challenge — switch to JavaScript or TypeScript.`
    ),
  },
  // Django concepts (2)
  {
    id: 'django-n-plus-one',
    title: 'Fix Django ORM N+1 Queries',
    difficulty: 'Medium',
    category: 'Django concepts',
    description: 'Rewrite a Django queryset listing resumes with owner profile and sections so it executes constant SQL queries instead of N+1.',
    examples: [{ input: '50 resumes with owner + sections', output: '2-3 queries total' }],
    timeComplexity: 'O(1) DB round-trips',
    spaceComplexity: 'O(n)',
    defaultLang: 'python',
    starterCode: makeStub(
      `// Switch language to Python for this Django ORM challenge.`,
      `def list_user_resumes(user):\n    return (\n        Resume.objects\n        .filter(owner=user)\n        .select_related("owner", "owner__profile")\n        .prefetch_related("sections")\n        .order_by("-updated_at")\n    )`
    ),
  },
  {
    id: 'django-object-permission',
    title: 'DRF Object-Level Ownership Permission',
    difficulty: 'Easy',
    category: 'Django concepts',
    description: 'Implement a Django REST Framework BasePermission ensuring users can only read or modify records they own.',
    examples: [{ input: 'request.user != obj.owner', output: '403 Forbidden' }],
    timeComplexity: 'O(1)',
    spaceComplexity: 'O(1)',
    defaultLang: 'python',
    starterCode: makeStub(
      `// Switch language to Python for this DRF challenge.`,
      `from rest_framework.permissions import BasePermission\n\nclass IsOwner(BasePermission):\n    def has_object_permission(self, request, view, obj):\n        return request.user.is_authenticated and getattr(obj, "owner_id", None) == request.user.id`
    ),
  },
];

export const CODING_CATEGORIES: CodingCategory[] = [
  'Arrays',
  'Strings',
  'Hash maps',
  'Sorting',
  'Searching',
  'Recursion',
  'Linked lists',
  'Trees',
  'SQL queries',
  'API development',
  'React concepts',
  'Django concepts',
];

export interface SkillQuizTrack {
  id: string;
  name: string;
  description: string;
  questions: Array<{
    id: string;
    topic: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

export const ASSESSMENT_TOPICS = [
  'HTML',
  'CSS',
  'JavaScript',
  'TypeScript',
  'React',
  'Python',
  'Django',
  'PostgreSQL',
  'Git',
  'REST APIs',
  'System design',
];

export const SKILL_QUIZ_TRACKS: SkillQuizTrack[] = [
  {
    id: 'frontend',
    name: 'Frontend Engineering',
    description: 'HTML, CSS, JavaScript, TypeScript, and React architecture.',
    questions: [
      {
        id: 'fe1',
        topic: 'React',
        prompt: 'Why is using array index as a React key problematic when reordering list items?',
        options: [
          'It breaks CSS flexbox layouts',
          'React may reuse component state and DOM nodes for the wrong item',
          'It disables TypeScript inference',
          'Keys must always be UUID strings',
        ],
        correctIndex: 1,
        explanation: 'Index keys bind identity to position rather than data, causing mismatched state on reorder or deletion.',
      },
      {
        id: 'fe2',
        topic: 'CSS',
        prompt: 'Which CSS properties animate purely on the compositor thread without triggering layout reflow?',
        options: ['top and left', 'width and height', 'transform and opacity', 'margin and padding'],
        correctIndex: 2,
        explanation: 'transform and opacity skip layout and paint steps, keeping animations smooth.',
      },
      {
        id: 'fe3',
        topic: 'HTML',
        prompt: 'What is the minimum WCAG AA contrast ratio for normal body text?',
        options: ['2.5:1', '3.0:1', '4.5:1', '7.0:1'],
        correctIndex: 2,
        explanation: 'WCAG AA specifies 4.5:1 for normal text and 3:1 for large text.',
      },
      {
        id: 'fe4',
        topic: 'TypeScript',
        prompt: 'What advantage does unknown have over any in TypeScript?',
        options: [
          'It skips runtime compilation',
          'It forces type narrowing before using properties or methods',
          'It allows implicit assignment to every type',
          'It reduces bundle size automatically',
        ],
        correctIndex: 1,
        explanation: 'unknown requires explicit type checks before use, keeping strict safety.',
      },
    ],
  },
  {
    id: 'backend',
    name: 'Python, Django & PostgreSQL',
    description: 'REST API design, PostgreSQL indexing, authentication, and ORM performance.',
    questions: [
      {
        id: 'be1',
        topic: 'PostgreSQL',
        prompt: 'When does a composite B-tree index on (owner_id, created_at) perform best?',
        options: [
          'Queries filtering only by created_at',
          'Queries filtering by owner_id and sorting or filtering by created_at',
          'Full-text search across long paragraphs',
          'Storing binary PDF documents',
        ],
        correctIndex: 1,
        explanation: 'B-tree composite indexes satisfy the leftmost prefix rule efficiently.',
      },
      {
        id: 'be2',
        topic: 'Django',
        prompt: 'Which QuerySet method joins ForeignKey relations in a single SQL query to prevent N+1 queries?',
        options: ['only()', 'select_related()', 'values_list()', 'distinct()'],
        correctIndex: 1,
        explanation: 'select_related performs SQL JOINs for single-valued relationships (ForeignKey / OneToOne).',
      },
      {
        id: 'be3',
        topic: 'REST APIs',
        prompt: 'Which HTTP method is designed to be idempotent for replacing an entire resource?',
        options: ['POST', 'PUT', 'CONNECT', 'TRACE'],
        correctIndex: 1,
        explanation: 'Repeating an identical PUT request leaves the server resource in the same state.',
      },
      {
        id: 'be4',
        topic: 'Git',
        prompt: 'Which command safely creates a new commit that undoes a prior shared commit without rewriting history?',
        options: ['git reset --hard', 'git revert', 'git push --force', 'git clean -fd'],
        correctIndex: 1,
        explanation: 'git revert preserves shared commit history while cleanly undoing changes.',
      },
    ],
  },
  {
    id: 'system-design',
    name: 'System Design & Security',
    description: 'Scalability, queues, resilience, rate limiting, and API hardening.',
    questions: [
      {
        id: 'sd1',
        topic: 'System design',
        prompt: 'Why offload PDF export or email sending from a synchronous request path?',
        options: [
          'Queues eliminate database storage',
          'They keep HTTP responses fast and support retries with backoff',
          'They bypass authentication',
          'They increase client memory',
        ],
        correctIndex: 1,
        explanation: 'Decoupling slow work improves latency and reliability under transient failures.',
      },
      {
        id: 'sd2',
        topic: 'System design',
        prompt: 'What is the purpose of a circuit breaker between services?',
        options: [
          'Encrypt JSON payloads',
          'Stop repeatedly calling a failing dependency so it can recover',
          'Balance CPU across containers',
          'Auto-increment primary keys',
        ],
        correctIndex: 1,
        explanation: 'Circuit breakers prevent cascading failures and allow graceful degradation.',
      },
      {
        id: 'sd3',
        topic: 'REST APIs',
        prompt: 'Which algorithm smoothly allows brief request bursts while enforcing an average rate?',
        options: ['Token bucket', 'Binary search', 'Two pointers', 'Bubble sort'],
        correctIndex: 0,
        explanation: 'Token bucket refills at a steady rate up to a bounded burst capacity.',
      },
      {
        id: 'sd4',
        topic: 'PostgreSQL',
        prompt: 'When is denormalization intentionally justified in PostgreSQL?',
        options: [
          'On every table by default',
          'When profiling proves read-heavy joins are a bottleneck and write sync is manageable',
          'When you want zero indexes',
          'Only inside temporary CSV files',
        ],
        correctIndex: 1,
        explanation: 'Denormalize selectively for measured read bottlenecks while safeguarding consistency.',
      },
    ],
  },
];
