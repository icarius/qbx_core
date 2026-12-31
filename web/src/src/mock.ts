import type { OpenMulticharData } from './types'

export async function mockNuiCallback(eventName: string, data?: any): Promise<any> {
  await new Promise((r) => setTimeout(r, 250))
  console.log('[mock]', eventName, data)

  switch (eventName) {
    case 'qbx_core:multichar:create':
      if (data.firstname === 'fail') return { success: false, error: 'Anything other than letters is not allowed.' }
      return { success: true }
    case 'qbx_core:multichar:delete':
      return { success: true }
    default:
      return true
  }
}

const mockData: OpenMulticharData = {
  characters: [
    {
      citizenid: 'ABC123XYZ',
      firstname: 'Jean',
      lastname: 'Dupont',
      gender: 0,
      birthdate: '01/01/1990',
      nationality: 'French',
      accountNumber: 'QB-12345',
      phoneNumber: '555-1234',
      cash: 500,
      bank: 15420,
      jobLabel: 'Police',
      jobGradeName: 'Sergeant',
      gangLabel: 'No Gang',
      gangGradeName: 'none',
    },
    {
      citizenid: 'DEF456UVW',
      firstname: 'Marie',
      lastname: 'Martin',
      gender: 1,
      birthdate: '15/06/1988',
      nationality: 'French',
      accountNumber: 'QB-67890',
      phoneNumber: '555-5678',
      cash: 120,
      bank: 3200,
      jobLabel: 'Civilian',
      jobGradeName: 'Freelancer',
      gangLabel: 'No Gang',
      gangGradeName: 'none',
    },
    null,
  ],
  config: {
    amount: 3,
    enableDeleteButton: true,
    limitNationalities: false,
    nationalities: ['American', 'French', 'German'],
    dateFormat: 'DD/MM/YYYY',
    dateMin: '1900-01-01',
    dateMax: '2010-01-01',
  },
  locale: {
    multicharTitle: 'Vos personnages',
    newCharacter: 'Nouveau personnage #%s',
    charMale: 'Homme',
    charFemale: 'Femme',
    play: 'Jouer',
    playDescription: 'Jouer avec %s',
    deleteCharacter: 'Supprimer le personnage',
    deleteCharacterDescription: 'Supprimer le personnage %s',
    confirmDelete: 'Êtes-vous sûr de vouloir supprimer ce personnage?',
    characterRegistrationTitle: 'Création de personnage',
    firstName: 'Prénom',
    lastName: 'Nom',
    nationality: 'Nationalité',
    gender: 'Genre',
    birthDate: 'Date de naissance',
    selectGender: 'Sélectionnez votre genre',
    noMatchCharacterRegistration: 'Les champs doivent contenir uniquement des lettres.',
  },
}

export function mockBoot() {
  setTimeout(() => {
    window.postMessage({ action: 'openMultichar', data: mockData }, '*')
  }, 100)
}
