/*
  DragonScript reports → email.

  Lives inside the "DragonScript reports" Google Form (⋮ → Apps Script),
  and runs on Google's servers each time a report arrives (the trigger
  "On form submit" calls onReport). It emails the report to the account
  that owns the form.

  Answers are found by question title, so the titles must stay:
  Type, Message, Reply email, Version.
*/

function onReport(e) {
  var answers = {};
  e.response.getItemResponses().forEach(function (r) {
    answers[r.getItem().getTitle()] = String(r.getResponse());
  });

  var type = answers["Type"] || "Other";
  var message = answers["Message"] || "(empty)";
  var replyTo = answers["Reply email"] || "";
  var version = answers["Version"] || "?";

  var body =
    "Type: " + type + "\n" +
    "Version: " + version + "\n" +
    "Reply email: " + (replyTo || "(none)") + "\n" +
    "Sent: " + e.response.getTimestamp() + "\n\n" +
    message;

  var mail = {
    to: Session.getEffectiveUser().getEmail(),
    subject: "[DragonScript] " + type + ": " + message.slice(0, 60).replace(/\s+/g, " "),
    body: body,
  };
  // Pressing Reply answers the user, if they left an address.
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(replyTo)) mail.replyTo = replyTo;

  MailApp.sendEmail(mail);
}
