export interface SampleTextMeta {
  topic: string;
  content: string;
}

/**
 * Built-in realistic e-commerce customer feedback dataset (10 entries, ~185-205 words each).
 * Covers: product quality, delivery delays, customer support, product packaging, pricing,
 * refund processing, mobile app usability, product descriptions, payment security, and replacement policies.
 */
export const ECOMMERCE_SAMPLE_FEEDBACK: SampleTextMeta[] = [
  {
    topic: "Product Quality",
    content:
      "I ordered the Apex Ceramic Coffee Grinder and Stainless Kettle bundle after comparing several mid-range kitchen brands online, and I have been using both daily for six weeks. From a pure hardware perspective, the build quality genuinely exceeded my expectations. The kettle spout pours cleanly without dripping onto the counter, the brushed steel base resists water spots, and the temperature hold function stays accurate within one degree. Similarly, the burr grinder feels solid in the hand, produces uniform medium-fine grounds for pour-over brewing, and runs noticeably quieter than my previous electric unit. The only minor mechanical flaw is that the plastic lid on the grinder hopper sits slightly loose if the beans are filled near the top rim, which requires holding it steady while grinding. Despite that small detail, the materials feel durable enough for years of morning routines. Customers clearly receive dependable engineering when the flagship appliances are manufactured without shortcuts, and consistent quality control across batches will keep repeat buyers confident when upgrading other kitchen essentials through your storefront.",
  },
  {
    topic: "Delivery Delays",
    content:
      "While I appreciated the product selection on your site, my recent shipping experience left me deeply frustrated before I even opened the order. During checkout, I paid an extra twelve dollars for two-day express delivery because the insulated travel mugs were intended as anniversary gifts before a Friday trip. Instead of shipping on Monday afternoon as promised in the confirmation email, the tracking status stayed stuck on label created for four full days. When the carrier finally scanned the parcel in Ohio, the estimated arrival slipped to the following Wednesday, causing me to buy temporary gifts locally at the last minute. What bothered me most was not only the carrier delay itself, but the complete lack of proactive notification when the warehouse missed its dispatch window. Sending automated delay alerts or automatically refunding express shipping fees whenever fulfillment misses the guaranteed cutoff would show accountability. Reliable logistics matter just as much as product design, because missed delivery promises quickly erode trust among shoppers planning time-sensitive purchases.",
  },
  {
    topic: "Customer Support",
    content:
      "After noticing a missing power adapter inside my desk lamp shipment, I contacted your customer support team through live chat expecting a slow scripted exchange. Instead, the representative Maya reviewed my order number within two minutes, apologized clearly without shifting blame, and arranged for a replacement adapter to ship from the nearest regional depot that same evening. Even better, she followed up by email forty-eight hours later with the active tracking link and checked that the lamp powered on properly once the missing cable arrived. That level of ownership turned what could have been a bitter first impression into a genuinely reassuring service experience. However, reaching a live agent initially required clicking through three repetitive automated chatbot menus that failed to recognize missing-part requests. Adding a direct shortcut for damaged or incomplete deliveries inside the help widget would save customers unnecessary steps while letting your knowledgeable support specialists resolve urgent fulfillment errors even faster.",
  },
  {
    topic: "Product Packaging",
    content:
      "My recent order of four glass pantry storage jars arrived with one shattered lid and visible dents along two corners of the outer shipping carton. Upon opening the box, it became obvious why breakage occurred during transit: the heavy glass jars were wrapped only in a single thin sheet of kraft paper with large empty air gaps inside an oversized box. Whenever the delivery van braked or stacked boxes in transit, the jars clearly collided against one another without rigid dividers or molded pulp inserts to absorb impact. On the positive side, I appreciate that your fulfillment center avoids non-recyclable foam peanuts and tries to keep materials curbside recyclable. However, eco-friendly packaging still has to protect fragile merchandise from standard parcel handling. Switching to snug corrugated cardboard partitions and double-walled cartons for glassware would dramatically cut breakage rates, prevent disappointed unboxing moments, and eliminate the waste and carbon cost of shipping duplicate replacement items across the country.",
  },
  {
    topic: "Pricing & Value",
    content:
      "I have shopped with your store for nearly two years, and while your core essentials remain well made, your recent pricing changes feel inconsistent across product categories. Last month I purchased a cotton bedding set during a seasonal promotion for eighty-nine dollars, which felt fair given the fabric weight and stitching quality. Two weeks later, the exact same set jumped to one hundred thirty-four dollars before being marked down to ninety-nine dollars under a flash banner, making the discount feel artificial rather than transparent. Additionally, small replacement accessories such as silicone gaskets and filter cartridges carry high standalone shipping thresholds that discourage routine maintenance orders. Shoppers do not mind paying premium prices when craftsmanship and durability justify the tag, yet unpredictable price swings make customers hesitate and wait indefinitely for coupons. Offering straightforward everyday pricing, bundle discounts on consumables, and transparent loyalty credits would encourage steady repeat orders instead of training buyers to abandon carts until the next promotional weekend.",
  },
  {
    topic: "Refund Processing",
    content:
      "Returning an incorrectly sized winter jacket was easy enough at the drop-off counter, yet the refund timeline afterward felt unnecessarily slow and opaque. According to the prepaid carrier receipt, your return warehouse received and signed for my parcel on November fourth, yet my account dashboard kept showing the return as in transit for eight additional days. When the status finally switched to inspected, I received a notice stating the refund would take another seven to ten business days to appear on my debit card, meaning nearly three weeks passed between shipping the unworn item back and seeing my money returned. By comparison, competing online retailers routinely trigger instant store credit or bank refunds the moment the carrier scans the return label. Waiting nearly a month ties up household budgets and discourages customers from trying apparel or footwear where sizing uncertainty is common. Speeding up warehouse intake scans and issuing immediate provisional refunds upon carrier drop-off would greatly improve checkout confidence.",
  },
  {
    topic: "Mobile App Usability",
    content:
      "I do most of my household shopping on your iOS mobile application during my evening commute, and the latest update introduced several frustrating navigation hurdles that slow down simple tasks. First, tapping into a product gallery to zoom on fabric texture frequently resets my scroll position back to the top of the page when I close the image viewer. Second, the saved wishlist tab fails to display live stock status or variant pricing until you open every single item individually, which makes comparing alternatives tedious on a small screen. On the bright side, the barcode scanner in the search bar works remarkably fast, and biometric Apple Pay checkout completes orders in seconds without re-typing shipping addresses. Fixing the scroll restoration bug, adding persistent size and color filters that stay sticky while browsing, and displaying stock indicators directly on wishlist cards would make mobile browsing match the polish of your fast one-tap checkout flow.",
  },
  {
    topic: "Product Descriptions",
    content:
      "Several items I ordered from your home office collection arrived looking noticeably different from what their catalog pages implied, mainly because key technical specifications were either buried or missing. For example, the adjustable monitor riser listed general outer dimensions, yet omitted the exact clearance height underneath the shelf and the maximum safe weight capacity for dual-arm mounts. Similarly, the matte slate desk mat appeared cool charcoal in studio photography under bright lighting, whereas the actual material looks distinctly olive green in normal indoor daylight. Adding standardized dimension diagrams, real-world lifestyle photos under natural lighting, compatibility notes, and verified material care instructions would eliminate guesswork before purchase. Customers return far fewer items when listing copy answers practical questions upfront instead of relying solely on vague marketing adjectives. Clearer product documentation benefits both buyers looking for an exact workspace fit and your warehouse team trying to reduce avoidable sizing and expectation-mismatch returns.",
  },
  {
    topic: "Payment Security",
    content:
      "As someone who regularly audits digital checkout flows for small businesses, I pay close attention to how e-commerce platforms handle payment security and account protection. Overall, your checkout experience inspired solid confidence: card processing redirects cleanly through encrypted tokenized gateways, saved cards never expose more than the last four digits, browser sessions enforce strict transport encryption, and suspicious shipping address changes immediately trigger an email verification alert. However, your customer account settings still lack optional two-factor authentication via authenticator apps or hardware passkeys, relying solely on standard email and password logins alongside occasional one-time email codes. Because stored delivery addresses, gift card balances, saved payment tokens, and order histories contain valuable personal information, giving security-conscious shoppers native multi-factor protection is overdue. Additionally, adding a clear active-sessions panel showing recent sign-in devices and locations with a one-click remote sign-out button would reassure cautious buyers even further. Strengthening account-level access security alongside your already reliable encrypted payment processor would position your platform well ahead of competing mid-market retailers.",
  },
  {
    topic: "Replacement Policies",
    content:
      "When the rechargeable desk fan I bought stopped oscillating after four months of light office use, I tested your advertised one-year replacement policy and came away impressed by the policy coverage yet annoyed by the verification friction. On one hand, covering mechanical failures for twelve full months without charging return postage shows genuine confidence in your product lineup, and once approved, the brand-new replacement unit arrived within three business days. On the other hand, the claim form required uploading a thirty-second high-resolution video file under ten megabytes while also attaching a handwritten serial code note next to the fan base, which forced me to compress and re-record the clip twice on my phone before submission succeeded. Keeping fraud checks reasonable makes sense, yet overly rigid file-size limits frustrate legitimate customers experiencing genuine defects. Accepting standard short videos up to fifty megabytes or offering instant QR code photo verification would make warranty replacements effortless and reinforce long-term brand loyalty.",
  },
];
