export default function containsLink (message) {
  // Regular expression to match URLs including those starting with www and ending with .com, excluding https://giphy.com
  const urlRegex = /^(?!https?:\/\/(?:www\.)?giphy\.com\/).*\b(?:https?:\/\/(?!giphy\.com(?:\/|$))[^\s/$.?#]+\.[^\s/]+(?!\.com\b)|(?:http?:\/\/(?!giphy\.com(?:\/|$))[^\s/$.?#]+\.[^\s/]+(?!\.com\b))|(?:www\.(?!giphy\.com(?:\/|$))[^\s/$.?#]+\.[^\s/]+(?!\.com\b))|\b\w+\.(?!giphy\.com(?:\/|$))(?:com\b|net\b|org\b|info\b|biz\b|co\.uk\b|org\.uk\b|gov\b|edu\b)\b).*/gi
  // Check if the message contains a URL
  return urlRegex.test(message)
}
