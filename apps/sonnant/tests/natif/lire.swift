// Écrit le texte lisible sur une capture d'écran. Usage : swift lire.swift capture.png
import AppKit
import Vision

let image = NSImage(contentsOfFile: CommandLine.arguments[1])!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
let demande = VNRecognizeTextRequest()
demande.recognitionLanguages = ["fr-FR"]
try VNImageRequestHandler(cgImage: image).perform([demande])
for ligne in demande.results ?? [] { print(ligne.topCandidates(1).first?.string ?? "") }
